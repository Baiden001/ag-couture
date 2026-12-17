"use client";

import Image from "next/image";
import { useState } from "react";
import { FABRICS, PHOTOS, type FabricKey, type PhotoKey } from "@/lib/assets";
import { scrollToTarget } from "@/lib/scroll";
import { setShopFilter } from "@/lib/shop-store";

type Colourway = { readonly name: string; readonly photo: PhotoKey; readonly fabric: FabricKey };

const COLOURWAYS: readonly Colourway[] = [
  { name: "Sunflower", photo: "daraBlue", fabric: "sun" },
  { name: "Patchwork", photo: "daraPatchwork", fabric: "patch" },
  { name: "Ember", photo: "daraMono", fabric: "ember" },
  { name: "Garden", photo: "daraGreen", fabric: "garden" },
];

/** Real garment photographs and existing fabric close-ups, paired by print. */
export const Colourways = () => {
  const [selected, setSelected] = useState(0);
  const active = COLOURWAYS[selected]!;

  return (
    <section id="colours" className="fabric-editorial" aria-labelledby="fabric-heading">
      <div className="editorial-container fabric-layout">
        <figure className="fabric-portrait">
          <div className="fabric-portrait-image editorial-image-reveal">
            {COLOURWAYS.map((way, i) => (
              <div className="fabric-portrait-frame" key={way.name} data-active={i === selected} aria-hidden={i !== selected}>
                <Image src={PHOTOS[way.photo].src} alt={PHOTOS[way.photo].alt} fill sizes="(max-width: 767px) 88vw, 46vw" quality={90} className="fabric-model" />
              </div>
            ))}
          </div>
          <figcaption className="fabric-caption">
            <span>The Dara Girlie Dress</span>
            <span aria-live="polite">{active.name}</span>
          </figcaption>
        </figure>

        <div className="fabric-content">
          <p className="luxury-eyebrow">The Dara collection</p>
          <h2 id="fabric-heading" className="luxury-heading">It&apos;s in <em>the details.</em></h2>
          <p className="fabric-intro">One silhouette, four moods. Explore the prints that give the Dara its character, from bold patchwork to rich garden florals.</p>
          <div className="fabric-macro-row">
            <figure className="fabric-macro">
              <div className="fabric-macro-image">
                {COLOURWAYS.map((way, i) => (
                  <div className="fabric-macro-frame" data-active={i === selected} aria-hidden={i !== selected} key={way.name}>
                    <Image src={FABRICS[way.fabric]} alt={`Close-up of the ${way.name} print`} fill sizes="(max-width: 767px) 45vw, 240px" quality={90} />
                  </div>
                ))}
              </div>
              <figcaption className="luxury-caption">A closer look</figcaption>
            </figure>
            <div className="fabric-options">
              <p className="luxury-caption">Select a print</p>
              <div role="group" aria-label="Dara prints" className="fabric-print-list">
                {COLOURWAYS.map((way, i) => (
                  <button key={way.name} type="button" aria-pressed={i === selected} className="fabric-print" onClick={() => setSelected(i)}>
                    <span className="fabric-print-swatch">
                      <Image src={FABRICS[way.fabric]} alt="" fill sizes="34px" />
                    </span>
                    <span>{way.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button className="luxury-link" type="button" onClick={() => { setShopFilter("Dara"); scrollToTarget("#shop"); }}>
            Shop the Dara <span className="editorial-arrow" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
