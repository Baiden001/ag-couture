import { clamp, easeInOutCubic, lerp, segment, smoothstep } from "./easing.ts";

/** The campaign cuts use the same scroll clock for the photographs and fabric. */
export const HERO_CUTS = [[0.22, 0.43], [0.54, 0.76]] as const;
export const HERO_LOOKS = [0, 0.45, 0.79] as const;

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

export type FabricPose = { readonly x: number; readonly y: number; readonly angle: number; readonly scale: number; readonly opacity: number };

/**
 * x is a fraction of the image width (the origin is the centre); y is a
 * fraction of the image height. One textile sweep follows each photo cut.
 * On arrival the fabric settles below the model's face instead of hiding it.
 */
export const fabricPoseAt = (progress: number, arrival = 1): FabricPose => {
  const p = clamp(progress);
  if (p < 0.2) {
    const exit = easeInOutCubic(segment(p, 0.04, 0.19));
    return {
      x: 0.14 + exit * 0.22,
      y: lerp(-0.49, -0.88, exit) + (1 - smoothstep(clamp(arrival))) * 0.22,
      angle: lerp(0.16, 0.26, exit),
      scale: 1.02,
      opacity: 1 - smoothstep(segment(p, 0.10, 0.20)),
    };
  }
  for (let i = 0; i < HERO_CUTS.length; i++) {
    const [start, end] = HERO_CUTS[i]!;
    if (p >= start - 0.018 && p <= end + 0.018) {
      const t = heroRevealAt(p, i + 1);
      const opacity = smoothstep(segment(p, start - 0.018, start + 0.025)) * (1 - smoothstep(segment(p, end - 0.024, end + 0.018)));
      return {
        x: lerp(-0.70, 0.70, t),
        y: 0.04 + 0.05 * Math.sin(t * Math.PI),
        angle: 1.15 + 0.18 * Math.sin(t * Math.PI),
        scale: 1.16,
        opacity,
      };
    }
  }
  return { x: 0.8, y: 0, angle: 1.2, scale: 1, opacity: 0 };
};

/** A broad woven cotton ribbon. Coordinates are in units of viewport height. */
export const CLOTH_COLUMNS = 92;
export const CLOTH_ROWS = 34;

/**
 * Inextensible-looking folds follow the long direction of the fabric; a slower
 * torsion turns the edge towards the light. The local coordinates are shared
 * by the browser scene and the offline fallback render.
 */
export const fabricVertex = (u: number, v: number, time: number): readonly [number, number, number] => {
  const tau = Math.PI * 2;
  const t = time * 0.62;
  const along = u - 0.5;
  const cross = v - 0.5;
  const width = 0.64 * (0.96 + 0.07 * Math.cos(u * tau - 0.2));
  const twist = 0.36 + 0.58 * Math.sin(u * tau * 0.77 - t * 0.46) + 0.26 * Math.sin(u * tau * 1.21 + t * 0.23);
  const bend = 0.10 * Math.sin(u * tau * 1.12 + t * 0.45) + 0.025 * Math.sin(u * tau * 2.3 - t * 0.2);
  const fold =
    0.056 * Math.sin(v * tau * 3.25 + u * tau * 0.72 - t * 0.45)
    + 0.021 * Math.sin(v * tau * 6.1 - u * tau * 1.6 + t * 0.22)
    + 0.012 * Math.sin(v * tau * 8.4 + u * tau * 0.5);
  const crossDistance = cross * width;
  return [
    along * 1.64 + 0.025 * Math.sin(v * tau * 0.9 + u * tau * 2.1 - t * 0.4),
    bend + crossDistance * Math.cos(twist) - fold * Math.sin(twist),
    0.11 * Math.sin(u * tau * 0.8 - t * 0.37) + crossDistance * Math.sin(twist) + fold * Math.cos(twist),
  ];
};
