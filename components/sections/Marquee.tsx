"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { registerGsap } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";

const ROWS = [
  { text: "Dara · Oyoe · Tando · Ade · Fola · ", outlined: false, direction: -1 },
  { text: "Esteem personified · ", outlined: true, direction: 1 },
] as const;

const BASE_SPEED = 40; // px/s
const VELOCITY_GAIN = 0.12;

/** Two rows of huge type that drift, and surge with scroll velocity (and flip with its direction). */
export const Marquee = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      registerGsap();
      const section = root.current;
      if (!section) return;
      const tracks = Array.from(section.querySelectorAll<HTMLElement>("[data-track]"));
      const offsets = tracks.map(() => 0);
      let velocity = 0;
      let direction = 1;
      let visible = false;

      const watcher = ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          visible = self.isActive;
        },
        onUpdate: (self) => {
          velocity = self.getVelocity();
          direction = self.direction;
        },
      });

      const tick = (_time: number, deltaMs: number) => {
        if (!visible) return;
        const dt = Math.min(deltaMs, 50) / 1000;
        velocity *= Math.exp(-dt * 3);
        tracks.forEach((track, i) => {
          const row = ROWS[i];
          if (!row) return;
          const width = track.scrollWidth / 2;
          const speed = (BASE_SPEED + Math.abs(velocity) * VELOCITY_GAIN) * row.direction * direction;
          offsets[i] = gsap.utils.wrap(-width, 0, (offsets[i] ?? 0) + speed * dt);
          track.style.transform = `translate3d(${offsets[i]}px,0,0)`;
        });
      };
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick);
        watcher.kill();
      };
    },
    { scope: root, dependencies: [reduced] },
  );

  return (
    <section ref={root} aria-hidden className="grid gap-2 overflow-hidden bg-paper py-14">
      {ROWS.map((row) => (
        <div key={row.text} className="overflow-hidden">
          <div
            data-track
            className={`flex w-max font-display text-[clamp(48px,9vw,120px)] leading-none font-semibold whitespace-nowrap will-change-transform ${
              row.outlined ? "text-transparent [-webkit-text-stroke:1.2px_var(--color-wine)]" : "text-wine"
            }`}
          >
            <span>{row.text.repeat(4)}</span>
            <span>{row.text.repeat(4)}</span>
          </div>
        </div>
      ))}
    </section>
  );
};
