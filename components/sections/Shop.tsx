"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { PHOTOS } from "@/lib/assets";
import { whatsappOrderUrl } from "@/lib/contact";
import { PRODUCTS, SHOP_FILTERS, formatPrice, productTitle, type ShopFilter } from "@/lib/products";
import { registerGsap } from "@/lib/scroll";
import { setShopFilter, useShopFilter } from "@/lib/shop-store";
import { useReducedMotion } from "@/lib/useReducedMotion";

const matches = (filter: ShopFilter, collection: string) => filter === "All" || filter === collection;

/** The shop: filter pills re-flow the grid with Flip; cards rise in once with a stagger. */
export const Shop = () => {
  const filter = useShopFilter();
  const reduced = useReducedMotion();
  const root = useRef<HTMLElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);
  const count = PRODUCTS.filter((p) => matches(filter, p.collection)).length;

  useGSAP(
    () => {
      registerGsap();
      gsap.registerPlugin(Flip);
      if (reduced) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-card]");
      gsap.set(cards, { opacity: 0, y: 40 });
      const batch = ScrollTrigger.batch(cards, {
        start: "top 92%",
        once: true,
        onEnter: (entered) => gsap.to(entered, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out", stagger: 0.09, overwrite: true }),
      });
      return () => batch.forEach((trigger) => trigger.kill());
    },
    { scope: root, dependencies: [reduced] },
  );

  // Capture positions before React re-renders the grid...
  const choose = (next: ShopFilter) => {
    if (!reduced && root.current) flipState.current = Flip.getState(root.current.querySelectorAll("[data-card]"));
    setShopFilter(next);
  };
  // ...and also when the filter changes from elsewhere (a collection card).
  const lastFilter = useRef(filter);
  if (lastFilter.current !== filter && !flipState.current && !reduced && root.current) {
    flipState.current = Flip.getState(root.current.querySelectorAll("[data-card]"));
  }
  lastFilter.current = filter;

  useLayoutEffect(() => {
    const state = flipState.current;
    if (!state) return;
    flipState.current = null;
    Flip.from(state, {
      duration: 0.6,
      ease: "power3.inOut",
      absolute: true,
      nested: true,
      onEnter: (elements) => gsap.fromTo(elements, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, y: 0, duration: 0.5, delay: 0.15 }),
      onLeave: (elements) => gsap.to(elements, { opacity: 0, scale: 0.92, duration: 0.3 }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }, [filter]);

  return (
    <section ref={root} id="shop" aria-label="Shop" className="mx-auto max-w-[1340px] px-4 py-[clamp(70px,9vw,120px)] md:px-[5vw]">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
        <div>
          <h2 className="text-[clamp(40px,5vw,64px)] text-deep">Shop the pieces</h2>
          <p className="tabular mt-2 text-sm font-medium text-muted" aria-live="polite">
            {count} {count === 1 ? "piece" : "pieces"}
            {filter !== "All" && ` in ${filter}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5" role="group" aria-label="Filter by collection">
          {SHOP_FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              onClick={() => choose(option)}
              className="min-h-11 rounded-full border-[1.5px] border-wine px-5 text-[13px] font-semibold text-wine transition-[background-color,color,transform] duration-200 hover:bg-wine/8 active:scale-[0.96] aria-pressed:bg-wine aria-pressed:text-[#fbf6ef]"
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-x-3.5 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] sm:gap-x-[22px] sm:gap-y-[34px]">
        {PRODUCTS.map((product) => {
          const photo = PHOTOS[product.photo];
          const title = productTitle(product);
          const shown = matches(filter, product.collection);
          return (
            <li key={product.id} data-card data-flip-id={product.id} className={shown ? "" : "hidden"} aria-hidden={!shown}>
              <article className="hover-zoom">
                <div className="relative aspect-[3/4] overflow-hidden bg-[#e9dccb]">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 300px"
                    className="object-cover object-[50%_10%] transition-transform duration-[800ms] ease-[cubic-bezier(.2,.7,.2,1)]"
                  />
                  <span className="absolute top-3 left-3 bg-[#fbf6ef] px-2.5 py-1 text-xs font-bold text-wine">{product.collection}</span>
                </div>
                <div className="mt-3 mb-2.5 flex flex-col justify-between gap-x-3 gap-y-0.5 text-[15px] font-semibold sm:flex-row">
                  <h3 className="font-sans text-[15px] leading-snug font-semibold">
                    {product.name}
                    <span className="block font-medium text-muted">{product.colourway}</span>
                  </h3>
                  <span className="tabular font-medium whitespace-nowrap text-muted">{formatPrice(product.priceGhs)}</span>
                </div>
                <a
                  href={whatsappOrderUrl(title)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 w-full items-center justify-center gap-2 border-[1.5px] border-ink text-[13px] font-semibold tracking-[0.03em] transition-[background-color,color,transform] duration-200 hover:bg-ink hover:text-[#fbf6ef] active:scale-[0.98]"
                >
                  Order on WhatsApp
                  <span className="sr-only">: {title} (opens WhatsApp)</span>
                </a>
              </article>
            </li>
          );
        })}
      </ul>
      <p className="mt-7 text-[13px] text-muted">Prices shown as GH₵ — until confirmed. Orders are taken on WhatsApp.</p>
    </section>
  );
};
