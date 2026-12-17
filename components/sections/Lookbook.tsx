"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { PHOTOS, type PhotoKey } from "@/lib/assets";
import { INSTAGRAM_URL } from "@/lib/contact";
import { swipeLook, wrapLook } from "@/lib/lookbook-navigation";

const LOOKS: readonly { photo: PhotoKey; title: string }[] = [
  { photo: "daraGreen", title: "Dara / Garden" },
  { photo: "outdoorMaxi", title: "Coral leaf maxi" },
  { photo: "heroPortrait", title: "Esteem personified" },
  { photo: "daraDuo", title: "Dara / Ember" },
  { photo: "daraBlue", title: "Dara / Sunflower" },
  { photo: "oyoeBubu", title: "Oyoe / Noir" },
  { photo: "daraPatchwork", title: "Dara / Patchwork" },
  { photo: "kimono", title: "The kimono" },
  { photo: "bubuPurple", title: "Oyoe / Violet" },
  { photo: "setPatch", title: "Oyoe / Patchwork" },
  { photo: "pantsBlue", title: "Tando / Azure" },
  { photo: "skirtBlue", title: "Azure wrap skirt" },
  { photo: "tieredSkirt", title: "Tando / Palm" },
  { photo: "slitSkirt", title: "Side-slit skirt" },
  { photo: "shirtdressGold", title: "Dara / Gold" },
  { photo: "twopieceSets", title: "Matching sets" },
];

/** Real fashion editorials, with an accessible full-screen, manual lookbook. */
export const Lookbook = () => {
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const active = LOOKS[index]!;
  const photo = PHOTOS[active.photo];
  const turn = (delta: number) => setIndex((i) => wrapLook(i + delta, LOOKS.length));
  const open = (i: number) => {
    setIndex(i);
    setIsOpen(true);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  };

  return (
    <section id="lookbook" className="lookbook-editorial" aria-labelledby="lookbook-heading">
      <div className="editorial-container">
        <header className="lookbook-heading-row">
          <div>
            <p className="luxury-eyebrow">The AG Couture lookbook</p>
            <h2 className="luxury-heading" id="lookbook-heading">An eye for <em>style.</em></h2>
          </div>
          <button type="button" className="luxury-link" onClick={() => open(0)}>
            Open the lookbook <span className="editorial-arrow" aria-hidden="true" />
          </button>
        </header>
        <div className="lookbook-spread">
          {LOOKS.slice(0, 3).map((look, i) => {
            const p = PHOTOS[look.photo];
            return (
              <button type="button" className={`lookbook-preview lookbook-preview-${i + 1}`} key={look.photo} onClick={() => open(i)} aria-label={`Open lookbook: ${look.title}`}>
                <span className="lookbook-preview-photo editorial-image-reveal">
                  <Image src={p.src} alt={p.alt} fill sizes={i === 0 ? "(max-width: 767px) 90vw, 44vw" : "(max-width: 767px) 44vw, 22vw"} quality={90} />
                </span>
                <span className="lookbook-preview-label">{look.title}<span className="editorial-arrow" aria-hidden="true" /></span>
              </button>
            );
          })}
        </div>
        <div className="lookbook-footer">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="luxury-link">More on Instagram <span className="editorial-arrow" aria-hidden="true" /></a>
        </div>
      </div>

      <dialog ref={dialog} className="lookbook-dialog" aria-labelledby="lookbook-dialog-title" data-lenis-prevent onClose={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault(); turn(event.key === "ArrowLeft" ? -1 : 1);
          }
        }}>
        <div className="lookbook-dialog-layout">
          <header className="lookbook-dialog-header">
            <h2 id="lookbook-dialog-title">AG Couture <span> / Lookbook</span></h2>
            <button type="button" className="lookbook-close" onClick={() => dialog.current?.close()} autoFocus aria-label="Close lookbook">Close <span className="lookbook-close-icon" aria-hidden="true" /></button>
          </header>
          <div className="lookbook-dialog-main"
            onTouchStart={(event) => { const point = event.touches[0]; if (point) touch.current = { x: point.clientX, y: point.clientY }; }}
            onTouchEnd={(event) => { const start = touch.current, point = event.changedTouches[0]; touch.current = null; if (!start || !point) return; const delta = swipeLook(point.clientX - start.x, point.clientY - start.y); if (delta) turn(delta); }}
            onTouchCancel={() => { touch.current = null; }}>
            <div className="lookbook-dialog-image" key={active.photo} style={{ "--look-max": `${Math.round(photo.width * 1.6)}px` } as React.CSSProperties}>
              {isOpen && <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 767px) 100vw, 68vw" quality={90} loading="eager" />}
            </div>
          </div>
          <footer className="lookbook-dialog-footer">
            <button type="button" onClick={() => turn(-1)} aria-label="Previous look" className="lookbook-page-button"><span className="lookbook-direction lookbook-direction-previous" aria-hidden="true" /></button>
            <div className="lookbook-dialog-caption" aria-live="polite">
              <strong>{active.title}</strong>
              <span>{index + 1} / {LOOKS.length}</span>
            </div>
            <button type="button" onClick={() => turn(1)} aria-label="Next look" className="lookbook-page-button"><span className="lookbook-direction" aria-hidden="true" /></button>
          </footer>
        </div>
      </dialog>
    </section>
  );
};
