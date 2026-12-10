"use client";

import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useRef } from "react";
import { FABRICS, PHOTOS, type FabricKey, type PhotoKey } from "@/lib/assets";
import { clamp, easeInOutCubic } from "@/lib/easing";
import { registerGsap } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";

type Colourway = { readonly name: string; readonly photo: PhotoKey; readonly fabric: FabricKey; readonly background: string };

/** Background tones are taken from each print. */
const COLOURWAYS: readonly Colourway[] = [
  { name: "Patchwork", photo: "daraPatchwork", fabric: "patch", background: "rgb(74 11 21)" },
  { name: "Sunflower", photo: "daraBlue", fabric: "sun", background: "rgb(22 33 70)" },
  { name: "Ember", photo: "daraMono", fabric: "ember", background: "rgb(84 34 18)" },
  { name: "Garden", photo: "daraGreen", fabric: "garden", background: "rgb(20 52 34)" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** "One silhouette. Four moods." Pinned; each print wipes up from the bottom and settles. */
export const Colourways = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      registerGsap();
      const section = root.current;
      if (!section) return;
      const q = (selector: string) => Array.from(section.querySelectorAll<HTMLElement>(selector));
      const frames = q("[data-frame]");
      const inners = q("[data-frame-inner]");
      const tones = q("[data-tone-layer]");
      const chips = q("[data-chip]");
      const name = section.querySelector<HTMLElement>("[data-name]");
      const counter = section.querySelector<HTMLElement>("[data-counter]");
      const last = COLOURWAYS.length - 1;
      let active = -1;

      const render = (p: number) => {
        const k = p * last;
        frames.forEach((frame, i) => {
          const inner = inners[i];
          if (i === 0) {
            if (inner) inner.style.transform = `scale(${1 + Math.min(k, 1) * 0.06})`;
            return;
          }
          // A composite-only wipe: the frame slides up while its image counter-slides, so it reads as a mask.
          const t = easeInOutCubic(clamp(k - (i - 1)));
          frame.style.transform = `translate3d(0, ${(1 - t) * 100}%, 0)`;
          if (inner) inner.style.transform = `translate3d(0, ${-(1 - t) * 100}%, 0) scale(${1.12 - t * 0.12})`;
        });
        const base = Math.floor(k);
        tones.forEach((tone, i) => {
          tone.style.opacity = i <= base ? "1" : `${clamp(k - base)}`;
          if (i > base + 1) tone.style.opacity = "0";
        });
        const index = Math.min(last, Math.round(k));
        if (index !== active) {
          active = index;
          chips.forEach((chip, i) => chip.setAttribute("aria-current", i === index ? "true" : "false"));
          const current = COLOURWAYS[index];
          if (name && current) name.textContent = current.name;
          if (counter) counter.textContent = `${pad(index + 1)} / ${pad(COLOURWAYS.length)}`;
        }
      };

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => render(self.progress),
        onRefresh: (self) => render(self.progress),
      });
      render(0);
      return () => trigger.kill();
    },
    { scope: root, dependencies: [reduced] },
  );

  return (
    <section ref={root} id="colours" aria-label="Dara colourways" className={reduced ? "relative bg-deep" : "relative h-[420vh] bg-deep"}>
      <div
        className={`${reduced ? "" : "sticky top-0 h-svh"} relative grid grid-cols-1 grid-rows-[minmax(0,1fr)_auto] gap-5 overflow-hidden px-4 pt-[76px] pb-10 text-[#f3e3c3] md:grid-cols-2 md:grid-rows-1 md:items-center md:gap-[4vw] md:px-[5vw] md:pt-20`}
      >
        <div aria-hidden className="absolute inset-0">
          {COLOURWAYS.map((c, i) => (
            <div key={c.name} data-tone-layer className="absolute inset-0" style={{ background: c.background, opacity: i === 0 ? 1 : 0 }} />
          ))}
        </div>

        <div className="relative row-start-2 md:row-start-1">
          <h2 className="text-[clamp(40px,5vw,72px)] text-paper">
            One silhouette.
            <br />
            Four moods.
          </h2>
          <p className="mt-4 mb-7 hidden max-w-[420px] text-[#e9d9bf] md:block">
            The Dara comes sleeveless or with soft balloon sleeves, in prints from patchwork brights to garden greens. Keep
            scrolling to try each one on.
          </p>
          <p data-name aria-live="polite" className="mt-3 min-h-[1.2em] font-display text-[clamp(26px,3vw,38px)] leading-[1.1] font-medium text-gold italic md:mt-0">
            {COLOURWAYS[0]?.name}
          </p>
          <ul className="mt-5 flex flex-wrap gap-3" aria-label="Prints">
            {COLOURWAYS.map((c, i) => (
              <li
                key={c.name}
                data-chip
                aria-current={i === 0 ? "true" : "false"}
                className="relative size-11 overflow-hidden rounded-full border-[3px] border-transparent transition-[transform,border-color] duration-300 aria-[current=true]:scale-[1.14] aria-[current=true]:border-gold md:size-[58px]"
              >
                <Image src={FABRICS[c.fabric]} alt={`${c.name} print swatch`} fill sizes="58px" className="object-cover" />
              </li>
            ))}
          </ul>
        </div>

        <div className="relative row-start-1 mx-auto aspect-[3/4] h-full max-h-full max-w-full justify-self-center md:col-start-2 md:h-[min(78vh,700px)]">
        <div className="absolute inset-0 overflow-hidden">
          {COLOURWAYS.map((c, i) => {
            const photo = PHOTOS[c.photo];
            return (
              <div
                key={c.name}
                data-frame
                className={reduced && i > 0 ? "hidden" : "absolute inset-0 overflow-hidden will-change-transform"}
                style={i > 0 && !reduced ? { transform: "translate3d(0,100%,0)" } : undefined}
              >
                <div data-frame-inner className="absolute inset-0 will-change-transform" style={i > 0 && !reduced ? { transform: "translate3d(0,-100%,0) scale(1.12)" } : undefined}>
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes="(max-width: 768px) 80vw, 40vw"
                    className="object-cover object-[50%_8%]"
                    priority={i === 0}
                  />
                </div>
              </div>
            );
          })}
        </div>
          <p data-counter aria-hidden className="tabular absolute top-6 right-3 hidden bg-paper/90 px-1 py-2 text-xs font-semibold tracking-[0.1em] text-deep [writing-mode:vertical-rl] md:block">
            01 / 04
          </p>
        </div>
      </div>
    </section>
  );
};
