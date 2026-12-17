/**
 * Bakes the garment's drape and sewing with a cloth simulation, for the 3D atelier.
 *
 *   node --experimental-strip-types scripts/bake-cloth.ts
 *
 * Writes public/atelier/cloth.bin (gzipped, delta-encoded int16 positions split into low and high
 * byte planes, little-endian) and
 * public/atelier/cloth.json (layout of the data). Rerun after changing the panels,
 * the dress form shape or the atelier timeline.
 *
 * The story it simulates, in the timeline's windows:
 *   1. Each cut panel is lifted by its top edge, carried over and laid on the form;
 *      the rest of the cloth hangs and swings under gravity, then settles on the form.
 *   2. Bodices are pinned at the waist and centre front, as a draper would.
 *   3. The seams close, progressively along their length, and the dress settles.
 */
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { ClothSim, type Vec3 } from "../lib/cloth-sim.ts";
import { segment, smootherstep } from "../lib/easing.ts";
import { FORM_BOTTOM, FORM_TOP, layoutPanels, TABLE_TOP, TABLE_X, torsoPoint } from "../lib/garment-geometry.ts";
import { ATELIER_TIMELINE, staggerRange } from "../lib/timeline.ts";

// --- timing -----------------------------------------------------------------
/** Real seconds per unit of scroll progress: a panel's carry (0.085) takes ≈1.7 s. */
const SECONDS_PER_P = 20;
const P0 = ATELIER_TIMELINE.drape.start - 0.004;
const P1 = ATELIER_TIMELINE.sew[1] + 0.016;
const FRAME_P = 0.0035;
const FRAMES = Math.ceil((P1 - P0) / FRAME_P) + 1;
const timeAt = (p: number): number => (p - P0) * SECONDS_PER_P;

// --- the cut panels, as they lie on the table ---------------------------------
const layout = layoutPanels();
/** Matches Garment.tsx: pieces sit slightly above the table, staggered, then lifted on separation. */
const pieceHeight = (index: number): number => 0.066 + index * 0.003 + 0.03;

type Panel = {
  readonly offset: number;
  readonly count: number;
  readonly columns: number;
  readonly rows: number;
  readonly flight: readonly [number, number];
  readonly id: string;
};

const panels: Panel[] = [];
const initial: number[] = [];
const wrapped: number[] = [];
layout.panels.forEach((placed, index) => {
  const { shape, definition } = placed;
  const count = shape.flat.length / 3;
  const range = staggerRange(ATELIER_TIMELINE.drape, index);
  panels.push({
    offset: initial.length / 3,
    count,
    columns: shape.columns,
    rows: shape.rows,
    flight: [timeAt(range[0]), timeAt(range[1])],
    id: definition.id,
  });
  for (let v = 0; v < count; v++) {
    // flat (x, y, 0) → table world: rotated -90° about x, then placed at the panel's slot.
    initial.push(placed.x + shape.flat[v * 3]!, TABLE_TOP + pieceHeight(index), placed.z - shape.flat[v * 3 + 1]!);
    wrapped.push(shape.wrapped[v * 3]!, shape.wrapped[v * 3 + 1]!, shape.wrapped[v * 3 + 2]!);
  }
});

const sim = new ClothSim(new Float32Array(initial), { gravity: 9.81 * 3.7, substeps: 64, drag: 0.6, friction: 0.55, maxSpeed: 40 });
const at = (array: readonly number[], i: number): Vec3 => ({ x: array[i * 3]!, y: array[i * 3 + 1]!, z: array[i * 3 + 2]! });

// --- cloth constraints ---------------------------------------------------------
const STRETCH = 1e-9;
const SHEAR = 4e-7;
const BEND = 6e-5;
for (const panel of panels) {
  const id = (i: number, j: number) => panel.offset + j * (panel.columns + 1) + i;
  for (let j = 0; j <= panel.rows; j++) {
    for (let i = 0; i <= panel.columns; i++) {
      if (i < panel.columns) sim.link(id(i, j), id(i + 1, j), STRETCH);
      if (j < panel.rows) sim.link(id(i, j), id(i, j + 1), STRETCH);
      if (i < panel.columns && j < panel.rows) {
        sim.link(id(i, j), id(i + 1, j + 1), SHEAR);
        sim.link(id(i + 1, j), id(i, j + 1), SHEAR);
      }
      if (i < panel.columns - 1) sim.link(id(i, j), id(i + 2, j), BEND);
      if (j < panel.rows - 1) sim.link(id(i, j), id(i, j + 2), BEND);
    }
  }
}

// --- colliders -------------------------------------------------------------------
const CLOTH_GAP = 0.03;
sim.collide((p) => {
  if (p.y >= 0.01) return false;
  p.y = 0.01;
  return true;
});

const tableHalfWidth = layout.sheetWidth / 2 + 0.5;
const tableHalfDepth = layout.sheetDepth / 2 + 0.5;
sim.collide((p) => {
  if (Math.abs(p.x - TABLE_X) > tableHalfWidth || Math.abs(p.z) > tableHalfDepth) return false;
  if (p.y > TABLE_TOP + 0.01 || p.y < TABLE_TOP - 0.35) return false;
  p.y = TABLE_TOP + 0.01;
  return true;
});

/** The torso as a polar radius table r(φ, y), sampled from the parametric surface. */
const Y0 = FORM_BOTTOM;
const Y1 = FORM_TOP;
const Y_STEPS = 151;
const PHI_STEPS = 180;
const radius = new Float32Array(Y_STEPS * PHI_STEPS);
for (let yi = 0; yi < Y_STEPS; yi++) {
  const y = Y0 + ((Y1 - Y0) * yi) / (Y_STEPS - 1);
  const best = new Float32Array(PHI_STEPS);
  for (let s = 0; s < 1440; s++) {
    const q = torsoPoint((s / 1440) * Math.PI * 2, y);
    const phi = Math.atan2(q.z, q.x);
    const bin = Math.floor(((phi + Math.PI) / (Math.PI * 2)) * PHI_STEPS) % PHI_STEPS;
    best[bin] = Math.max(best[bin]!, Math.hypot(q.x, q.z));
  }
  for (let b = 0; b < PHI_STEPS; b++) radius[yi * PHI_STEPS + b] = best[b] || best[(b + 1) % PHI_STEPS] || best[(b + PHI_STEPS - 1) % PHI_STEPS]!;
}
const bodyRadius = (phi: number, y: number): number => {
  const fy = Math.min(Y_STEPS - 1.001, Math.max(0, ((y - Y0) / (Y1 - Y0)) * (Y_STEPS - 1)));
  const fp = (((phi + Math.PI) / (Math.PI * 2)) * PHI_STEPS) % PHI_STEPS;
  const y0 = Math.floor(fy);
  const p0 = Math.floor(fp);
  const ty = fy - y0;
  const tp = fp - p0;
  const r = (yi: number, pi: number) => radius[yi * PHI_STEPS + (pi % PHI_STEPS)]!;
  const a = r(y0, p0) * (1 - tp) + r(y0, p0 + 1) * tp;
  const b = r(y0 + 1, p0) * (1 - tp) + r(y0 + 1, p0 + 1) * tp;
  return a * (1 - ty) + b * ty;
};
sim.collide((p) => {
  if (p.y < Y0 || p.y > Y1 + 0.1) return false;
  const r = Math.hypot(p.x, p.z);
  const phi = Math.atan2(p.z, p.x);
  const limit = bodyRadius(phi, Math.min(p.y, Y1)) + CLOTH_GAP;
  if (r >= limit || r < 1e-6) return false;
  p.x *= limit / r;
  p.z *= limit / r;
  return true;
});
// The stand's pole below the torso.
sim.collide((p) => {
  if (p.y > Y0) return false;
  const r = Math.hypot(p.x, p.z);
  const limit = 0.09;
  if (r >= limit || r < 1e-6) return false;
  p.x *= limit / r;
  p.z *= limit / r;
  return true;
});

// --- hands and pins ------------------------------------------------------------------
const cubic = (a: number, b: number, c: number, d: number, t: number): number => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

const heldUntil = new Float32Array(sim.count).fill(Infinity);
for (const panel of panels) {
  const [start, end] = panel.flight;
  const isCollar = panel.id === "collar";
  const hangLength = (panel.rows > 20 ? 1.05 : 1) * Math.abs(initial[(panel.offset + panel.rows * (panel.columns + 1)) * 3 + 2]! - initial[panel.offset * 3 + 2]!);
  for (let v = 0; v < panel.count; v++) {
    const particle = panel.offset + v;
    const row = Math.floor(v / (panel.columns + 1));
    const isHandle = row === 0 || isCollar;
    // Everything waits on the table until its panel is picked up.
    heldUntil[particle] = isHandle ? Infinity : start + 0.05;
    sim.inverseMass[particle] = 0;
    if (!isHandle) continue;
    const from = at(initial, particle);
    const to = at(wrapped, particle);
    const outward = Math.hypot(to.x, to.z) > 1e-6 ? { x: to.x / Math.hypot(to.x, to.z), z: to.z / Math.hypot(to.x, to.z) } : { x: 0, z: 1 };
    const peak = Math.max(from.y, to.y) + (isCollar ? 0.8 : Math.min(hangLength, 4) * 0.55 + 0.6);
    sim.anchor({
      particle,
      target: (t, out) => {
        const k = smootherstep(segment(t, start, end));
        out.x = cubic(from.x, from.x, to.x + outward.x * 1.1, to.x, k);
        out.y = cubic(from.y, peak, peak * 0.75 + to.y * 0.25, to.y, k);
        out.z = cubic(from.z, from.z + 0.6, to.z + outward.z * 1.1, to.z, k);
        return 0;
      },
    });
  }
}

/** A draper's pins: points pulled onto the form after the panel lands. */
const pinTo = (particle: number, landed: number) => {
  const to = at(wrapped, particle);
  sim.anchor({
    particle,
    target: (t, out) => {
      out.x = to.x;
      out.y = to.y;
      out.z = to.z;
      if (t < landed) return Infinity;
      return 10 ** -(3 + 4 * smootherstep(segment(t, landed, landed + 0.5)));
    },
  });
};
for (const panel of panels) {
  const landed = panel.flight[1] + 0.1;
  const last = panel.rows;
  const id = (i: number, j: number) => panel.offset + j * (panel.columns + 1) + i;
  if (panel.id.startsWith("bodice")) {
    for (let i = 0; i <= panel.columns; i += 3) pinTo(id(i, last), landed);
    for (let j = 3; j < last; j += 3) {
      pinTo(id(0, j), landed);
      pinTo(id(panel.columns, j), landed);
    }
  }
  if (panel.id.startsWith("skirt")) {
    for (let j = 4; j <= last; j += 8) {
      pinTo(id(0, j), landed);
      pinTo(id(panel.columns, j), landed);
    }
  }
}

// --- seams ---------------------------------------------------------------------------
const [sewStart, sewEnd] = [timeAt(ATELIER_TIMELINE.sew[0]), timeAt(ATELIER_TIMELINE.sew[1])];
const panelOf = new Int16Array(sim.count);
panels.forEach((panel, index) => panelOf.fill(index, panel.offset, panel.offset + panel.count));
const buckets = new Map<string, number[]>();
const key = (p: Vec3) => `${Math.round(p.x * 200)},${Math.round(p.y * 200)},${Math.round(p.z * 200)}`;
for (let i = 0; i < sim.count; i++) {
  const k = key(at(wrapped, i));
  const list = buckets.get(k) ?? [];
  list.push(i);
  buckets.set(k, list);
}
let seamCount = 0;
// Closed sleeve tubes and collar are sewn to themselves, not just to neighbouring panels.
// The earlier solver only joined different panels, leaving the balloon sleeves open.
for (const panel of panels) {
  if (!panel.id.startsWith("sleeve") && panel.id !== "collar") continue;
  for (let j = 0; j <= panel.rows; j++) {
    const a = panel.offset + j * (panel.columns + 1);
    const b = a + panel.columns;
    sim.seam({ a, b, compliance: (t) => t < sewStart ? Infinity : 10 ** -(2 + 6 * smootherstep(segment(t, sewStart, sewEnd))) });
    seamCount++;
  }
}

for (const list of buckets.values()) {
  for (let x = 0; x < list.length; x++) {
    for (let y = x + 1; y < list.length; y++) {
      const a = list[x]!;
      const b = list[y]!;
      if (panelOf[a] === panelOf[b]) continue;
      // Seams close from the top down, as the machine runs along them.
      const height = wrapped[a * 3 + 1]!;
      const startAt = sewStart + (sewEnd - sewStart) * 0.75 * segment(5.7 - height, 0, 5.2);
      sim.seam({ a, b, compliance: (t) => (t < startAt ? Infinity : 10 ** -(2 + 6 * smootherstep(segment(t, startAt, startAt + 0.35)))) });
      seamCount++;
    }
  }
}

// --- run and record ----------------------------------------------------------------------
const frames: Float32Array[] = [];
const frameSeconds = FRAME_P * SECONDS_PER_P;
for (let f = 0; f < FRAMES; f++) {
  if (f > 0) {
    const t = sim.now + frameSeconds;
    for (let i = 0; i < sim.count; i++) if (heldUntil[i]! <= t && sim.inverseMass[i] === 0) sim.inverseMass[i] = 1;
    sim.step(frameSeconds);
  }
  const frame = sim.position.slice();
  // Tailoring isn't a free-falling sheet: the closed seams, pressed collar,
  // gathered cuffs and shaped sleeve heads give the sewn garment a stable fit.
  // Preserve the physically simulated carry and drape, then ease the assembled
  // panels into their shared, photo-referenced sewn surfaces before buttons.
  const progress = P0 + f * FRAME_P;
  const finishing = smootherstep(segment(progress, 0.615, 0.66));
  for (let i = 0; i < frame.length; i++) {
    frame[i] = frame[i]! + (wrapped[i]! - frame[i]!) * finishing;
  }
  frames.push(frame);
}

// --- encode ---------------------------------------------------------------------------------
const min = [Infinity, Infinity, Infinity];
const max = [-Infinity, -Infinity, -Infinity];
for (const frame of frames) {
  for (let i = 0; i < frame.length; i++) {
    min[i % 3] = Math.min(min[i % 3]!, frame[i]!);
    max[i % 3] = Math.max(max[i % 3]!, frame[i]!);
  }
}
/** 0.2 mm steps: far below what reaches the screen, and coarse enough for the deltas to compress. */
const scale = 0.0008;
if (Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!) / scale > 65000) throw new Error("Cloth bounds too large for int16");
const quantize = (value: number, axis: number) => Math.round((value - min[axis]!) / scale) - 32500;

/** First stored frame per panel: the frame its carry begins (before that it lies still on the table). */
const firstFrame = panels.map((panel) => Math.max(0, Math.floor((panel.flight[0] / SECONDS_PER_P) / FRAME_P)));
/** Changes under this many steps (≈1.6 mm) are dropped: solver jitter, invisible but costly to store. */
const DEADBAND = 2;
const values: number[] = [];
panels.forEach((panel, index) => {
  const held = new Int16Array(panel.count * 3);
  for (let f = firstFrame[index]!; f < FRAMES; f++) {
    const frame = frames[f]!;
    for (let v = 0; v < panel.count * 3; v++) {
      const q = quantize(frame[panel.offset * 3 + v]!, v % 3);
      if (f === firstFrame[index]) {
        held[v] = q;
        values.push(q);
        continue;
      }
      const delta = q - held[v]!;
      if (Math.abs(delta) <= DEADBAND) {
        values.push(0);
        continue;
      }
      held[v] = q;
      values.push(delta);
    }
  }
});
const data = Int16Array.from(values);
// Low bytes, then high bytes: small deltas make the high plane almost all 0x00/0xff, which gzip loves.
const bytes = new Uint8Array(data.buffer);
const planes = new Uint8Array(bytes.length);
for (let i = 0; i < data.length; i++) {
  planes[i] = bytes[i * 2]!;
  planes[data.length + i] = bytes[i * 2 + 1]!;
}
const packed = gzipSync(planes, { level: 9 });
writeFileSync("public/atelier/cloth.bin", packed);
writeFileSync(
  "public/atelier/cloth.json",
  `${JSON.stringify(
    {
      p0: P0,
      frameP: FRAME_P,
      frames: FRAMES,
      min,
      scale,
      offset: 32500,
      panels: panels.map((panel, index) => ({ id: panel.id, vertexCount: panel.count, firstFrame: firstFrame[index] })),
    },
    null,
    2,
  )}\n`,
);
console.log(
  `particles ${sim.count}, links/seams ${seamCount} seam pairs, frames ${FRAMES}, raw ${(data.byteLength / 1e6).toFixed(2)} MB, gzipped ${(packed.byteLength / 1e6).toFixed(2)} MB`,
);
