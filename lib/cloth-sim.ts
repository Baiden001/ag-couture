/**
 * A small position-based cloth solver for baking the drape and sewing of the
 * garment offline (scripts/bake-cloth.ts). It uses many small substeps with one
 * constraint pass each ("small steps" XPBD), which is stable and cheap enough
 * to bake a few seconds of a ~5k-particle garment in a few seconds of CPU.
 *
 * Pure functions and typed arrays only, so it runs under Node and is testable.
 */

export type Vec3 = { x: number; y: number; z: number };

/** Distance constraint between particles a and b. Compliance 0 = inextensible. */
type Link = { readonly a: number; readonly b: number; readonly rest: number; readonly compliance: number };

/** A particle pulled toward a moving target (a pin, a hand, a seam partner). */
export type Anchor = {
  readonly particle: number;
  /** Writes the anchor's target for time t into `out`; returns its compliance (Infinity = inactive). */
  readonly target: (t: number, out: Vec3) => number;
};

export type Seam = { readonly a: number; readonly b: number; readonly compliance: (t: number) => number };

/** Something the cloth cannot pass through: pushes p out and returns true on contact. */
export type Collider = (p: Vec3) => boolean;

export type ClothOptions = {
  readonly gravity: number;
  readonly substeps: number;
  /** Fraction of velocity kept per second (air drag). */
  readonly drag: number;
  /** Tangential velocity kept on contact per substep (0 = sticks, 1 = slides). */
  readonly friction: number;
  /** Speed limit; a deep collision correction must not turn into a launch. */
  readonly maxSpeed: number;
};

export class ClothSim {
  readonly count: number;
  readonly position: Float32Array;
  private readonly previous: Float32Array;
  private readonly velocity: Float32Array;
  /** 0 = kinematic (held), 1 = free. */
  readonly inverseMass: Float32Array;
  private readonly links: Link[] = [];
  private readonly anchors: Anchor[] = [];
  private readonly seams: Seam[] = [];
  private readonly colliders: Collider[] = [];
  private time = 0;

  private readonly options: ClothOptions;

  constructor(initial: Float32Array, options: ClothOptions) {
    this.options = options;
    this.count = initial.length / 3;
    this.position = initial.slice();
    this.previous = initial.slice();
    this.velocity = new Float32Array(initial.length);
    this.inverseMass = new Float32Array(this.count).fill(1);
  }

  get now(): number {
    return this.time;
  }

  link(a: number, b: number, compliance: number): void {
    const rest = this.distance(a, b);
    if (rest > 1e-6) this.links.push({ a, b, rest, compliance });
  }

  /** Link with an explicit rest length (e.g. the flat pattern length). */
  linkWithRest(a: number, b: number, rest: number, compliance: number): void {
    this.links.push({ a, b, rest, compliance });
  }

  anchor(anchor: Anchor): void {
    this.anchors.push(anchor);
  }

  seam(seam: Seam): void {
    this.seams.push(seam);
  }

  collide(collider: Collider): void {
    this.colliders.push(collider);
  }

  /** Moves the particle and clears its velocity (for kinematic placement). */
  place(i: number, p: Vec3): void {
    const k = i * 3;
    this.position[k] = this.previous[k] = p.x;
    this.position[k + 1] = this.previous[k + 1] = p.y;
    this.position[k + 2] = this.previous[k + 2] = p.z;
    this.velocity[k] = this.velocity[k + 1] = this.velocity[k + 2] = 0;
  }

  private distance(a: number, b: number): number {
    const p = this.position;
    return Math.hypot(p[a * 3]! - p[b * 3]!, p[a * 3 + 1]! - p[b * 3 + 1]!, p[a * 3 + 2]! - p[b * 3 + 2]!);
  }

  /** Advances by `dt` seconds. */
  step(dt: number): void {
    const { substeps, gravity, drag, friction, maxSpeed } = this.options;
    const h = dt / substeps;
    const keep = drag ** h;
    const p = this.position;
    const prev = this.previous;
    const v = this.velocity;
    const w = this.inverseMass;
    const target: Vec3 = { x: 0, y: 0, z: 0 };
    const probe: Vec3 = { x: 0, y: 0, z: 0 };

    for (let s = 0; s < substeps; s++) {
      this.time += h;
      for (let i = 0; i < this.count; i++) {
        const k = i * 3;
        prev[k] = p[k]!;
        prev[k + 1] = p[k + 1]!;
        prev[k + 2] = p[k + 2]!;
        if (w[i] === 0) continue;
        v[k + 1] = v[k + 1]! - gravity * h;
        p[k] = p[k]! + v[k]! * keep * h;
        p[k + 1] = p[k + 1]! + v[k + 1]! * keep * h;
        p[k + 2] = p[k + 2]! + v[k + 2]! * keep * h;
      }

      // Distance constraints (XPBD with one iteration per substep).
      const h2 = h * h;
      for (const { a, b, rest, compliance } of this.links) {
        const wa = w[a]!;
        const wb = w[b]!;
        const wsum = wa + wb;
        if (wsum === 0) continue;
        const ka = a * 3;
        const kb = b * 3;
        const dx = p[ka]! - p[kb]!;
        const dy = p[ka + 1]! - p[kb + 1]!;
        const dz = p[ka + 2]! - p[kb + 2]!;
        const len = Math.hypot(dx, dy, dz);
        if (len < 1e-9) continue;
        const c = len - rest;
        const lambda = -c / (wsum + compliance / h2);
        const sx = (dx / len) * lambda;
        const sy = (dy / len) * lambda;
        const sz = (dz / len) * lambda;
        p[ka] = p[ka]! + sx * wa;
        p[ka + 1] = p[ka + 1]! + sy * wa;
        p[ka + 2] = p[ka + 2]! + sz * wa;
        p[kb] = p[kb]! - sx * wb;
        p[kb + 1] = p[kb + 1]! - sy * wb;
        p[kb + 2] = p[kb + 2]! - sz * wb;
      }

      // Seams pull their two edges together.
      for (const seam of this.seams) {
        const compliance = seam.compliance(this.time);
        if (!Number.isFinite(compliance)) continue;
        const { a, b } = seam;
        const wsum = w[a]! + w[b]!;
        if (wsum === 0) continue;
        const ka = a * 3;
        const kb = b * 3;
        const alpha = 1 / (wsum + compliance / h2);
        for (let d = 0; d < 3; d++) {
          const c = p[ka + d]! - p[kb + d]!;
          p[ka + d] = p[ka + d]! - c * alpha * w[a]!;
          p[kb + d] = p[kb + d]! + c * alpha * w[b]!;
        }
      }

      // Anchors: pins and hands. Kinematic particles snap; free ones are pulled.
      for (const { particle, target: at } of this.anchors) {
        const compliance = at(this.time, target);
        if (!Number.isFinite(compliance)) continue;
        const k = particle * 3;
        if (w[particle] === 0 || compliance === 0) {
          p[k] = target.x;
          p[k + 1] = target.y;
          p[k + 2] = target.z;
          continue;
        }
        const alpha = 1 / (w[particle]! + compliance / h2);
        p[k] = p[k]! + (target.x - p[k]!) * alpha * w[particle]!;
        p[k + 1] = p[k + 1]! + (target.y - p[k + 1]!) * alpha * w[particle]!;
        p[k + 2] = p[k + 2]! + (target.z - p[k + 2]!) * alpha * w[particle]!;
      }

      // Collisions with friction, then velocities from the corrected positions.
      for (let i = 0; i < this.count; i++) {
        const k = i * 3;
        let touched = false;
        if (w[i] !== 0) {
          probe.x = p[k]!;
          probe.y = p[k + 1]!;
          probe.z = p[k + 2]!;
          for (const collider of this.colliders) touched = collider(probe) || touched;
          p[k] = probe.x;
          p[k + 1] = probe.y;
          p[k + 2] = probe.z;
        }
        let vx = (p[k]! - prev[k]!) / h;
        let vy = (p[k + 1]! - prev[k + 1]!) / h;
        let vz = (p[k + 2]! - prev[k + 2]!) / h;
        if (touched) {
          vx *= friction;
          vy *= friction;
          vz *= friction;
        }
        const speed = Math.hypot(vx, vy, vz);
        if (speed > maxSpeed) {
          vx *= maxSpeed / speed;
          vy *= maxSpeed / speed;
          vz *= maxSpeed / speed;
        }
        v[k] = vx;
        v[k + 1] = vy;
        v[k + 2] = vz;
      }
    }
  }
}
