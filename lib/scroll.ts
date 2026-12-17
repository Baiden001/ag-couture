"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

let lenis: Lenis | null = null;
let registered = false;

export const registerGsap = (): void => {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger);
  registered = true;
};

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Starts Lenis and drives it from GSAP's ticker, so ScrollTrigger and Lenis share one clock. */
export const startSmoothScroll = (): (() => void) => {
  registerGsap();
  if (prefersReducedMotion()) return () => undefined;

  const instance = new Lenis({ lerp: 0.1, wheelMultiplier: 1, touchMultiplier: 1.2, anchors: { offset: 0 } });
  lenis = instance;
  instance.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => instance.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  return () => {
    gsap.ticker.remove(tick);
    instance.destroy();
    lenis = null;
  };
};

export const scrollToTarget = (target: string | HTMLElement): void => {
  if (lenis) {
    lenis.scrollTo(target, { offset: 0, duration: 1.4 });
    return;
  }
  const element = typeof target === "string" ? document.querySelector(target) : target;
  element?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
};

/** The campaign's look buttons use the same scroll clock as the wheel/touch. */
export const scrollToOffset = (top: number): void => {
  if (lenis) {
    lenis.scrollTo(top, { duration: 1.35 });
    return;
  }
  window.scrollTo({ top, behavior: prefersReducedMotion() ? "instant" : "smooth" });
};
