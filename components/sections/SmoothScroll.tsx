"use client";

import { useEffect } from "react";
import { startSmoothScroll } from "@/lib/scroll";

/** Lenis wired to GSAP's ticker; skipped under reduced motion. */
export const SmoothScroll = () => {
  useEffect(() => startSmoothScroll(), []);
  return null;
};
