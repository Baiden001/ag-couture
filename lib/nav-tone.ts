/**
 * The nav's look depends on what scrolls under it. Sections write the tone
 * straight onto the nav element (no React state, it changes on scroll).
 */
export type NavTone = "light-on-dark" | "dark-on-light" | "solid";

export const NAV_ID = "site-nav";

export const setNavTone = (tone: NavTone): void => {
  const nav = document.getElementById(NAV_ID);
  if (nav && nav.dataset.tone !== tone) nav.dataset.tone = tone;
};
