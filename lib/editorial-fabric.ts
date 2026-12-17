import { clamp, easeInOutCubic, lerp, segment, smoothstep } from "./easing.ts";

/** The cuts, camera approach and cloth motion share the same scroll clock. */
export const HERO_CUTS = [[0.22, 0.44], [0.54, 0.77]] as const;
export const HERO_LOOKS = [0, 0.46, 0.80] as const;

export const heroRevealAt = (p: number, index: number): number => {
  if (index === 0) return 1;
  const cut = HERO_CUTS[index - 1];
  return cut ? easeInOutCubic(segment(p, cut[0], cut[1])) : 1;
};

export const heroLookAt = (p: number): number => {
  let look = 0;
  for (const [start, end] of HERO_CUTS) if (p >= (start + end) / 2) look++;
  return look;
};

export type Textile = "patchwork" | "ember" | "oyoe";
export const TEXTILES: readonly Textile[] = ["patchwork", "ember", "oyoe"];
export const TEXTILE_ASSETS = {
  patchwork: { map: "/hero/dara-fabric.webp", poster: "/hero/fabric-poster.webp", repeat: [2.4, 0.95] },
  ember: { map: "/hero/ember-fabric.webp", poster: "/hero/ember-poster.webp", repeat: [3.15, 2.04] },
  oyoe: { map: "/hero/oyoe-fabric.webp", poster: "/hero/oyoe-poster.webp", repeat: [2.4, 2.05] },
} as const;

export type FabricInteraction = { readonly pointerX: number; readonly pointerY: number; readonly momentum: number };
export const STILL_FABRIC: FabricInteraction = { pointerX: 0, pointerY: 0, momentum: 0 };
export type FabricSpring = { readonly displacement: number; readonly velocity: number };

/** A damped, underdamped spring stores a little scroll energy after the input
 * stops. Small substeps make the response independent of refresh rate. */
export const advanceFabricSpring = (state: FabricSpring, target: number, dt: number): FabricSpring => {
  let displacement = state.displacement, velocity = state.velocity;
  let remaining = clamp(dt, 0, 0.065);
  const force = clamp(target, -1, 1);
  while (remaining > 1e-7) {
    const step = Math.min(remaining, 1 / 120);
    velocity += (force * 38 - displacement * 38 - velocity * 10.5) * step;
    displacement += velocity * step;
    remaining -= step;
  }
  return { displacement: clamp(displacement, -1.12, 1.12), velocity };
};

export type FabricPose = {
  readonly x: number; readonly y: number; readonly z: number; readonly angle: number;
  readonly tiltX: number; readonly tiltY: number; readonly scale: number;
  readonly opacity: number; readonly macro: number; readonly textile: Textile;
};

/** The reveal is a softly diagonal cut hidden underneath the fabric. */
export const heroMaskAt = (p: number, index: number): string => {
  const t = heroRevealAt(p, index);
  if (t <= 0) return "inset(0 100% 0 0)";
  if (t >= 1 || index === 0) return "inset(0)";
  const centre = lerp(-0.12, 1.12, t);
  const slope = 0.075 * Math.sin(Math.PI * t);
  const top = clamp(centre + slope) * 100;
  const bottom = clamp(centre - slope) * 100;
  return `polygon(0 0, ${top}% 0, ${bottom}% 100%, 0 100%)`;
};

/**
 * Viewport-relative placement; z moves the textile physically closer to the
 * perspective camera. The opening settles in the corner, then each cut uses
 * the incoming look's real photographed print. Interaction is deliberately
 * bounded so the cloth never obscures the resting photograph.
 */
export const fabricPoseAt = (progress: number, arrival = 1, motion: FabricInteraction = STILL_FABRIC): FabricPose => {
  const p = clamp(progress);
  const mx = clamp(motion.pointerX, -1, 1), my = clamp(motion.pointerY, -1, 1);
  const energy = clamp(motion.momentum, -1, 1);
  if (p < 0.2) {
    const exit = easeInOutCubic(segment(p, 0.035, 0.19));
    const approach = 1 - smoothstep(clamp(arrival));
    return {
      x: 0.26 + exit * 0.37 + mx * 0.035 + approach * 0.09,
      y: lerp(-0.51, -0.91, exit) - approach * 0.24 + my * 0.025 - energy * 0.028,
      z: 0.09 + Math.abs(mx) * 0.036,
      angle: lerp(0.33, 0.58, exit) + mx * 0.055 + energy * 0.04,
      tiltX: my * 0.10, tiltY: mx * 0.13,
      scale: 0.92,
      opacity: 1 - smoothstep(segment(p, 0.12, 0.2)),
      macro: 0, textile: "patchwork",
    };
  }
  for (let i = 0; i < HERO_CUTS.length; i++) {
    const [start, end] = HERO_CUTS[i]!;
    if (p >= start - 0.022 && p <= end + 0.022) {
      const t = heroRevealAt(p, i + 1);
      const macro = Math.sin(Math.PI * t) ** 2;
      const opacity = smoothstep(segment(p, start - 0.022, start + 0.021)) * (1 - smoothstep(segment(p, end - 0.021, end + 0.022)));
      return {
        x: lerp(-0.62, 0.62, t) + mx * 0.022,
        y: 0.02 - 0.045 * macro + my * 0.018 - energy * 0.02,
        z: 0.08 + 0.63 * macro,
        angle: 1.35 + 0.15 * Math.sin(Math.PI * t) + energy * 0.07,
        tiltX: my * 0.06 + macro * 0.07,
        tiltY: mx * 0.10 - energy * 0.08,
        scale: 1.13 + 0.27 * macro,
        opacity, macro, textile: i === 0 ? "ember" : "oyoe",
      };
    }
  }
  return { x: 0.8, y: 0, z: 0, angle: 1.35, tiltX: 0, tiltY: 0, scale: 1, opacity: 0, macro: 0, textile: p < 0.53 ? "ember" : "oyoe" };
};

/** Cloth dimensions in viewport-height units. A cross section is integrated
 * from tangent angles, not stretched by a normal-displacement sine wave.
 * This preserves the weft's length while the folds become deeper or shallower. */
export const CLOTH_COLUMNS = 84;
export const CLOTH_ROWS = 34;
export const CLOTH_WIDTH = 0.70;

const tangentAngle = (u: number, v: number, t: number, energy: number) => {
  const tau = Math.PI * 2;
  const twist = 0.20 + 0.48 * Math.sin(u * tau * 0.78 - t * 0.43)
    + 0.22 * Math.sin(u * tau * 1.21 + t * 0.21) + energy * 0.18 * Math.sin(Math.PI * u);
  const depth = 0.78 + 0.16 * Math.cos(u * tau * .77 + t * .32) + Math.abs(energy) * .12;
  // Irregular low-frequency folds with a few smaller creases; their positions
  // travel down the cloth instead of flapping every point in phase.
  return twist + depth * Math.sin(tau * (2.75 * v + 0.64 * u) - t * .53)
    + .27 * Math.sin(tau * (5.3 * v - .93 * u) + t * .28)
    + .12 * Math.sin(tau * (8.1 * v + .28 * u) - t * .19);
};

export const fabricVertex = (u: number, v: number, time: number, momentum = 0): readonly [number, number, number] => {
  const tau = Math.PI * 2, t = time * 0.58;
  const a = u - 0.5, energy = clamp(momentum, -1, 1);
  // Gravity gives the centre of the cloth a deeper drape. Momentum gently
  // changes the bias of the sag and torsion as the textile is pulled past lens.
  const sag = -(0.105 + Math.abs(energy) * 0.025) * (1 - 4 * a * a);
  const bend = sag + 0.043 * Math.sin(u * tau * 1.1 + t * 0.43) + energy * a * 0.047;
  const zCentre = 0.079 * Math.sin(u * tau * .83 - t * .32);
  const width = CLOTH_WIDTH * (0.97 + 0.04 * Math.cos(u * tau - 0.2));
  const steps = 10;
  const dv = (v - .5) / steps;
  let y = 0, z = 0;
  for (let i = 0; i < steps; i++) {
    const theta = tangentAngle(u, .5 + (i + .5) * dv, t, energy);
    y += Math.cos(theta) * dv * width;
    z += Math.sin(theta) * dv * width;
  }
  const edge = 2 * Math.abs(v - .5);
  const x = a * 1.74 + edge * edge * .013 * Math.sin(v * tau * 1.7 + u * tau * 2.1 - t * .4);
  return [x, bend + y, zCentre + z];
};

/** The same integrated cross-section, evaluated once per mesh edge. Unlike
 * calling fabricVertex for every vertex, it walks outwards from the centre of
 * each column only once, keeping the runtime cost small enough for phones. */
export const writeFabricMesh = (target: Float32Array, time: number, momentum = 0): void => {
  const tau = Math.PI * 2, t = time * .58, energy = clamp(momentum, -1, 1);
  const centreRow = CLOTH_ROWS / 2;
  for (let i = 0; i <= CLOTH_COLUMNS; i++) {
    const u = i / CLOTH_COLUMNS, a = u - .5;
    const sag = -(.105 + Math.abs(energy) * .025) * (1 - 4 * a * a);
    const bend = sag + .043 * Math.sin(u * tau * 1.1 + t * .43) + energy * a * .047;
    const zCentre = .079 * Math.sin(u * tau * .83 - t * .32);
    const width = CLOTH_WIDTH * (.97 + .04 * Math.cos(u * tau - .2));
    const write = (j: number, y: number, z: number) => {
      const v = j / CLOTH_ROWS, edge = 2 * Math.abs(v - .5);
      const k = (j * (CLOTH_COLUMNS + 1) + i) * 3;
      target[k] = a * 1.74 + edge * edge * .013 * Math.sin(v * tau * 1.7 + u * tau * 2.1 - t * .4);
      target[k + 1] = bend + y;
      target[k + 2] = zCentre + z;
    };
    write(centreRow, 0, 0);
    for (const direction of [-1, 1]) {
      let y = 0, z = 0;
      const dv = direction / CLOTH_ROWS;
      for (let step = 1; step <= centreRow; step++) {
        const theta = tangentAngle(u, .5 + (step - .5) * dv, t, energy);
        y += Math.cos(theta) * dv * width;
        z += Math.sin(theta) * dv * width;
        write(centreRow + step * direction, y, z);
      }
    }
  }
};
