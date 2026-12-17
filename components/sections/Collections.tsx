"use client";

import Image from "next/image";
import { PHOTOS, type PhotoKey } from "@/lib/assets";
import type { Collection } from "@/lib/products";
import { scrollToTarget } from "@/lib/scroll";
import { setShopFilter } from "@/lib/shop-store";

type CollectionCard = { readonly name: Collection; readonly photo: PhotoKey; readonly description: string; readonly className: string };

const CARDS: readonly CollectionCard[] = [
  { name: "Dara", photo: "daraDuo", description: "Maxi dresses & shirt-dresses", className: "collection-dara" },
  { name: "Oyoe", photo: "oyoeBubu", description: "Bubu, short bubu & two-pieces", className: "collection-oyoe" },
  { name: "Tando", photo: "pantsBlue", description: "Skirts & wide-leg trousers", className: "collection-tando" },
];

const choose = (name: Collection) => {
  setShopFilter(name);
  scrollToTarget("#shop");
};

/** A quiet magazine-style composition instead of a long, pinned carousel. */
export const Collections = () => (
  <section id="collections" className="collections-editorial" aria-labelledby="collections-heading">
    <div className="editorial-container">
      <header className="collection-section-header">
        <h2 className="luxury-heading" id="collections-heading">The <em>collections.</em></h2>
        <button type="button" className="luxury-link" onClick={() => { setShopFilter("All"); scrollToTarget("#shop"); }}>
          Shop all pieces <span className="editorial-arrow" aria-hidden="true" />
        </button>
      </header>
      <div className="collection-spread">
        {CARDS.map((card) => {
          const photo = PHOTOS[card.photo];
          return (
            <article className={`collection-editorial-card ${card.className}`} key={card.name}>
              <button type="button" className="collection-card-action" onClick={() => choose(card.name)} aria-label={`Shop the ${card.name} collection`}>
                <span className="collection-photo editorial-image-reveal">
                  <Image src={photo.src} alt={photo.alt} fill sizes={card.name === "Tando" ? "(max-width: 767px) 90vw, 360px" : "(max-width: 767px) 90vw, 52vw"} quality={90} />
                </span>
                <span className="collection-card-text">
                  <span>
                    <span className="collection-card-name">{card.name}</span>
                    <span className="collection-card-description">{card.description}</span>
                  </span>
                  <span className="collection-arrow editorial-arrow" aria-hidden="true" />
                </span>
              </button>
            </article>
          );
        })}
        <aside className="collection-coming">
          <span className="luxury-eyebrow">Coming soon</span>
          <h3>Ade <em>&amp;</em> Fola</h3>
          <p>Menswear &amp; corporate collections.</p>
        </aside>
      </div>
    </div>
  </section>
);
