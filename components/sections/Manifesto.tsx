"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useRef } from "react";
import { registerGsap } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";

const MANIFESTO =
  "At the heart of AG Couture is one belief. What you wear should affirm you. Esteem isn't loud — it's in the way you walk into a room, and that is what we sew into every seam.";

/** The brand belief, lit word by word as you scroll. */
export const Manifesto = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const text = useRef<HTMLParagraphElement>(null);

  useGSAP(
    () => {
      if (reduced || !text.current) return;
      registerGsap();
      gsap.registerPlugin(SplitText);
      let split: SplitText | null = null;
      let tween: gsap.core.Tween | null = null;
      // Split after the display font is ready, so word boxes match the final glyphs.
      document.fonts.ready.then(() => {
        if (!text.current) return;
        split = SplitText.create(text.current, { type: "words", tag: "span", aria: "none" });
        tween = gsap.fromTo(
          split.words,
          // Dimmed words still clear 3:1 against paper (large text), so the copy stays legible before it lights up.
          { color: "#977a80" },
          {
            color: "#4A0B15",
            ease: "none",
            stagger: 0.1,
            scrollTrigger: { trigger: text.current, start: "top 80%", end: "bottom 45%", scrub: 0.6 },
          },
        );
      });
      return () => {
        tween?.scrollTrigger?.kill();
        tween?.kill();
        split?.revert();
      };
    },
    { scope: root, dependencies: [reduced] },
  );

  return (
    <section ref={root} id="story" aria-label="Our story" className="mx-auto max-w-[1180px] px-4 py-[clamp(60px,10vw,140px)] md:px-[5vw]">
      <p ref={text} className="font-display text-[clamp(30px,4.4vw,58px)] leading-[1.18] font-medium text-deep">
        {MANIFESTO}
      </p>
      <p className="mt-7 text-sm font-semibold text-muted">AG Couture · a fashion brand, not just clothing</p>
    </section>
  );
};
