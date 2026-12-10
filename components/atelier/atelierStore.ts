/**
 * Shared, mutable atelier state — deliberately free of three.js imports so the
 * DOM side can write to it without pulling the 3D bundle into first load.
 * Written by scroll and the progress driver, read in useFrame. Never React state.
 */
export const atelierState = {
  /** Raw scroll progress, 0–1. */
  target: 0,
  /** Damped progress the scene renders. */
  progress: 0,
  /** Seconds since the scene started. */
  time: 0,
  /** False while the section is off screen: rendering pauses. */
  active: false,
  /** Ambient motion (camera sway, drift) is on. Off under reduced motion and during the intro. */
  ambient: false,
  /** Freeze progress at a value (visual checkpoints / stills). */
  locked: null as number | null,
  /** A point the camera should lean in to follow (world units), and how strongly (0–1). */
  focus: { x: 0, y: 0, z: 0, weight: 0 },
};

let requestFrame: (() => void) | null = null;

export const setFrameRequester = (requester: (() => void) | null): void => {
  requestFrame = requester;
};

/** Ask the atelier canvas for a frame (scroll changed, section became visible…). */
export const invalidateAtelier = (): void => requestFrame?.();

/** Freeze the story at a progress value (or release with null). Used for checkpoints and stills. */
export const lockAtelierProgress = (progress: number | null): void => {
  atelierState.locked = progress;
  invalidateAtelier();
};
