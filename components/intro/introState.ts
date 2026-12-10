/** Curtain progress (0 closed → 1 fully open), shared outside React. */
export const introState = {
  progress: 0,
  listeners: new Set<() => void>(),
};

export const setIntroProgress = (progress: number): void => {
  const crossed = (introState.progress >= 1) !== (progress >= 1);
  introState.progress = progress;
  if (crossed) introState.listeners.forEach((listener) => listener());
};
