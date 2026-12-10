/**
 * Every timing in the atelier scroll story, as fractions of its progress (0–1).
 * Tune the story here; the 3D scene and the DOM overlay both read from this.
 */
export type Range = readonly [start: number, end: number];

export const ATELIER_TIMELINE = {
  /** Start of each of the 7 text steps (intro + 6 stages). */
  steps: [0, 0.04, 0.16, 0.38, 0.58, 0.72, 0.91],

  unroll: [0.03, 0.16],
  patternDrop: { start: 0.16, duration: 0.04, stagger: 0.008 },
  cut: [0.24, 0.36],
  sheetFade: [0.36, 0.39],
  separate: [0.365, 0.4],
  tissueLift: { start: 0.37, duration: 0.03, stagger: 0.004 },

  formAppears: 0.3,
  tape: { start: 0.4, duration: 0.035, stagger: 0.035 },
  tapeOut: [0.48, 0.5],
  drape: { start: 0.47, duration: 0.085, stagger: 0.007 },
  pinsIn: { start: 0.575, duration: 0.012, stagger: 0.0016 },

  /** The seams close on the form (baked cloth) while the camera is at the machine. */
  sew: [0.6, 0.65],
  /** The treadle machine runs a seam through: two layers feed under the needle. */
  machine: [0.596, 0.654],
  pinsOut: { start: 0.66, duration: 0.012, stagger: 0.0009 },
  /** Each button is sewn on by hand: needle and thread through its holes. */
  buttons: { start: 0.676, duration: 0.012, stagger: 0.0024 },

  night: [0.7, 0.76],
  turn: [0.735, 0.9],
  drift: [0.9, 1],

  canvasOut: [0.91, 0.955],
  pleats: { start: 0.915, duration: 0.035, stagger: 0.005 },
  notes: { start: 0.955, duration: 0.02, stagger: 0.008 },
  notesText: [0.96, 0.98],
  swatch: [0.97, 0.995],
} as const;

/** Camera keyframes: [progress, position, target]. The camera glides through them on one spline. */
export type CameraKeyframe = readonly [number, readonly [number, number, number], readonly [number, number, number]];

export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  // The first four frame the cutting table, whose top is TABLE_TOP (≈3.4) above the floor.
  [0, [-7.2, 14.4, 7.4], [-7.2, 3.4, -1.6]],
  [0.1, [-3.4, 8.2, 7.2], [-7.2, 3.4, 0.8]],
  [0.2, [-7.2, 14.4, 5], [-7.2, 3.4, 0]],
  [0.3, [-5.6, 10.8, 5.2], [-7.2, 3.4, 0.2]],
  [0.38, [-2.6, 6.8, 11], [-2.4, 3.6, 0]],
  [0.44, [0.6, 5, 6.4], [0, 4.6, 0]],
  [0.53, [3.6, 4.6, 9.4], [0, 3.4, 0]],
  // The treadle machine: close on the needle as the seam feeds through.
  [0.598, [4.19, 4.31, -2.04], [4.69, 3.56, -3.24]],
  [0.648, [4.43, 3.96, -2.64], [4.69, 3.56, -3.3]],
  // Swing wide of the sleeve on the way back to the form.
  [0.668, [2.8, 5, 4.6], [0.2, 4.7, 0.4]],
  // Back at the form: buttons sewn on by hand down the placket.
  [0.686, [0.6, 5.1, 3.2], [0, 4.7, 0.5]],
  [0.74, [0, 3.7, 11], [0, 3.3, 0]],
  [0.9, [1.2, 3.9, 10.8], [0, 3.3, 0]],
  [1, [1.2, 3.9, 10.8], [0, 3.3, 0]],
];

/** Close-up windows, where the portrait multiplier relaxes from 1.85 toward 1.55 (spec suggests ≈1.4; 1.55 keeps the subject clear of the step text on phones). */
export const CAMERA_CLOSEUPS: readonly Range[] = [
  [0.4, 0.5],
  [0.57, 0.72],
];

export const CAMERA_FRAMING = {
  desktopDistance: 1.15,
  desktopCloseDistance: 1.05,
  portraitDistance: 1.85,
  portraitCloseDistance: 1.55,
  desktopFov: 34,
  portraitFov: 46,
  /** Shift the subject right on desktop (fraction of width) and up on portrait (fraction of height). */
  desktopOffsetX: 0.2,
  portraitOffsetY: 0.2,
} as const;

/** While the shears cut, the camera leaves the spline and follows them from this offset. */
export const CUT_FOLLOW = {
  offset: [1.6, 3.4, 3.2] as const,
  easeIn: [0.238, 0.258] as const,
  easeOut: [0.342, 0.362] as const,
};

export const PROGRESS_DAMPING = 4.2;

export const stepIndexAt = (p: number): number => {
  let index = 0;
  ATELIER_TIMELINE.steps.forEach((start, i) => {
    if (p >= start) index = i;
  });
  return index;
};

type Staggered = { readonly start: number; readonly duration: number; readonly stagger: number };

/** Range for item `i` of a staggered sequence. */
export const staggerRange = (s: Staggered, i: number): Range => [
  s.start + i * s.stagger,
  s.start + i * s.stagger + s.duration,
];
