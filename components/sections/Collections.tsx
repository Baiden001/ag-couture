"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useRef } from "react";
import { PHOTOS, type PhotoKey } from "@/lib/assets";
import type { Collection } from "@/lib/products";
import { registerGsap, scrollToTarget } from "@/lib/scroll";
import { setShopFilter } from "@/lib/shop-store";
import { useReducedMotion } from "@/lib/useReducedMotion";

type CollectionCard = { readonly name: Collection; readonly photo: PhotoKey; readonly description: string };

const CARDS: readonly CollectionCard[] = [
  { name: "Dara", photo: "daraBlue", description: "Maxi dresses & shirt-dresses" },
  { name: "Oyoe", photo: "oyoeBubu", description: "Bubu, short bubu & two-pieces" },
  { name: "Tando", photo: "pantsGold", description: "Skirts & wide-leg trousers" },
];

const TOTAL = CARDS.length + 1;
const pad = (n: number) => String(n).padStart(2, "0");

/** Horizontal pinned scroll through the collections; choosing one filters the shop. */
export const Collections = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      registerGsap();
      const section = root.current;
      const track = section?.querySelector<HTMLElement>("[data-track]");
      if (!section || !track) return;
      const images = Array.from(section.querySelectorAll<HTMLElement>("[data-parallax]"));
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const eased = gsap.parseEase("power1.inOut")(self.progress);
          track.style.transform = `translate3d(${-distance() * eased}px,0,0)`;
          images.forEach((image, i) => {
            image.style.transform = `translate3d(0, ${(self.progress - 0.5) * -60 + i * 4}px, 0)`;
          });
        },
      });
      return () => trigger.kill();
    },
    { scope: root, dependencies: [reduced] },
  );

  const choose = (name: Collection) => {
    setShopFilter(name);
    scrollToTarget("#shop");
  };

  return (
    <section ref={root} id="collections" aria-label="Collections" className={reduced ? "bg-sand py-20" : "relative h-[360vh] bg-sand"}>
      <div className={`${reduced ? "" : "sticky top-0 h-svh"} flex flex-col justify-center gap-7 overflow-hidden pt-20 pb-10`}>
        <div className="flex items-end justify-between gap-4 px-4 md:px-[5vw]">
          <h2 className="text-[clamp(40px,5vw,68px)] text-deep">The collections</h2>
          <p className="tabular pb-2 text-sm font-semibold text-muted">{pad(TOTAL)} collections</p>
        </div>
        <ul data-track className={`flex gap-6 px-4 md:px-[5vw] ${reduced ? "overflow-x-auto" : "w-max will-change-transform"}`}>
          {CARDS.map((card, i) => {
            const photo = PHOTOS[card.photo];
            return (
              <li key={card.name} className="w-[min(380px,78vw)] flex-none">
                <button
                  type="button"
                  onClick={() => choose(card.name)}
                  className="group block w-full text-left"
                >
                  <span className="relative block h-[min(56vh,500px)] overflow-hidden bg-[#e3d4c0]">
                    <span data-parallax className="absolute inset-x-0 -top-[9%] block h-[118%] will-change-transform">
                      <Image src={photo.src} alt="" fill sizes="(max-width: 768px) 78vw, 380px" className="object-cover object-[50%_10%] transition-transform duration-700 ease-[var(--ease-couture)] group-hover:scale-[1.04]" />
                    </span>
                    <span aria-hidden className="tabular absolute top-3 left-3 bg-paper px-2.5 py-1 text-xs font-bold text-wine">
                      {pad(i + 1)} / {pad(TOTAL)}
                    </span>
                  </span>
                  <span className="mt-3.5 flex items-baseline justify-between gap-3">
                    <span className="font-display text-[34px] leading-none font-semibold text-wine">{card.name}</span>
                    <span className="text-[13px] font-semibold text-wine opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                      Shop {card.name} →
                    </span>
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{card.description}</span>
                </button>
              </li>
            );
          })}
          <li className="w-[min(380px,78vw)] flex-none">
            <div className="grid h-[min(56vh,500px)] place-items-center bg-deep p-7 text-center text-[#f3e3c3]">
              <div>
                Coming soon
                <b className="my-2.5 block font-display text-[52px] leading-none font-semibold text-paper">Ade &amp; Fola</b>
                Menswear and corporate pieces, the AG way.
              </div>
            </div>
            <h3 className="mt-3.5 text-[34px] text-wine">Next drop</h3>
            <p className="mt-0.5 text-sm text-muted">Men&apos;s &amp; corporate collections</p>
          </li>
        </ul>
      </div>
    </section>
  );
};
