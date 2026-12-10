export const clamp = (value: number, min = 0, max = 1): number => Math.min(max, Math.max(min, value));

/** Maps `p` from the range [start, end] to [0, 1], clamped. */
export const segment = (p: number, start: number, end: number): number => clamp((p - start) / (end - start));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export const smoothstep = (t: number): number => t * t * (3 - 2 * t);

export const smootherstep = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Frame-rate independent exponential damping toward `target`. */
export const damp = (current: number, target: number, lambda: number, dt: number): number =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

export type Rgb = readonly [number, number, number];

export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  Math.round(lerp(a[0], b[0], t)),
  Math.round(lerp(a[1], b[1], t)),
  Math.round(lerp(a[2], b[2], t)),
];
