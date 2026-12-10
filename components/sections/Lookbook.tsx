"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Image from "next/image";
import { useRef } from "react";
import { PHOTOS, type PhotoKey } from "@/lib/assets";
import { INSTAGRAM_URL } from "@/lib/contact";
import { registerGsap } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";

/** Three columns, each moving at its own speed. */
const COLUMNS: readonly { readonly speed: number; readonly photos: readonly PhotoKey[]; readonly className?: string }[] = [
  { speed: -0.18, photos: ["outdoorMaxi", "twopieceSets", "pantsBlue", "heroPortrait"] },
  { speed: 0.12, photos: ["kimono", "daraDuo", "bubuPurple", "slitSkirt"], className: "-mt-[30%]" },
  { speed: -0.3, photos: ["tieredSkirt", "skirtBlue", "setPatch", "shirtdressGold"], className: "max-sm:hidden" },
];

export const Lookbook = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      registerGsap();
      gsap.utils.toArray<HTMLElement>("[data-column]").forEach((column, i) => {
        const speed = COLUMNS[i]?.speed ?? 0;
        gsap.fromTo(
          column,
          { y: () => -0.5 * speed * 900 },
          { y: () => 0.5 * speed * 900, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true } },
        );
      });
    },
    { scope: root, dependencies: [reduced] },
  );

  return (
    <section ref={root} id="lookbook" aria-label="Lookbook" className="overflow-hidden bg-night px-4 py-[clamp(70px,9vw,120px)] text-[#f3e3c3] md:px-[5vw]">
      <div className="mx-auto mb-10 flex max-w-[1240px] flex-wrap items-end justify-between gap-4">
        <h2 className="text-[clamp(40px,5vw,64px)] text-paper">Lookbook</h2>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="py-2 font-semibold underline-offset-4 hover:underline">
          More on Instagram →
        </a>
      </div>
      <div className="mx-auto grid h-[100svh] max-w-[1240px] grid-cols-2 gap-[18px] overflow-hidden sm:h-[min(150vh,1300px)] sm:grid-cols-3">
        {COLUMNS.map((column, i) => (
          <div key={i} data-column className={`flex flex-col gap-[18px] will-change-transform ${column.className ?? ""}`}>
            {column.photos.map((key) => {
              const photo = PHOTOS[key];
              return (
                <div key={key} className="relative aspect-[3/4] overflow-hidden bg-deep">
                  <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 640px) 50vw, 33vw" className="object-cover" />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
};
