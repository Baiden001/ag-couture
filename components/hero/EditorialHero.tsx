"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { PHOTOS, type PhotoKey } from "@/lib/assets";
import { fabricPoseAt, HERO_LOOKS, heroLookAt, heroRevealAt } from "@/lib/editorial-fabric";
import { clamp } from "@/lib/easing";
import { setNavTone } from "@/lib/nav-tone";
import { scrollToOffset, scrollToTarget } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";
import type { FabricRenderer } from "./fabric-renderer";

const SHOTS: readonly { photo: PhotoKey; name: string; collection: string; position: string; mobile: string }[] = [
  { photo: "daraPatchwork", name: "Patchwork", collection: "The Dara Collection", position: "50% 20%", mobile: "50% 13%" },
  { photo: "daraDuo", name: "Ember", collection: "The Dara Collection", position: "50% 44%", mobile: "50% 33%" },
  { photo: "oyoeBubu", name: "Monochrome", collection: "The Oyoe Collection", position: "50% 24%", mobile: "50% 12%" },
];

const Chevron = ({ direction }: { direction: "left" | "right" }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" width="19" height="19">
    <path d={direction === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/**
 * An editorial made from AG Couture's photographs. The real photos stay in the
 * DOM (never generated or deformed); the camera moves and fabric is a separate
 * 3D layer that sweeps past the cuts. The whole entrance lasts two scroll lengths.
 */
export const EditorialHero = () => {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const fabricHost = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLDivElement>(null);
  const frames = useRef<(HTMLDivElement | null)[]>([]);
  const current = useRef(0);
  const renderedProgress = useRef(0);
  const [look, setLook] = useState(0);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!root.current || !stage.current || !fabricHost.current || !poster.current) return;
    const section = root.current, sticky = stage.current, host = fabricHost.current, fallback = poster.current;
    let renderer: FabricRenderer | undefined;
    let disposed = false;
    let raf = 0;
    let p = 0;
    let latest = 0;
    let isVisible = true;
    let start = performance.now();

    const select = (index: number) => {
      if (current.current === index) return;
      current.current = index;
      setLook(index);
    };

    const paintPhotos = (progress: number) => {
      frames.current.forEach((frame, index) => {
        if (!frame) return;
        const reveal = heroRevealAt(progress, index);
        frame.style.clipPath = index === 0 ? "inset(0)" : `inset(0 ${(1 - reveal) * 100}% 0 0 round 0px)`;
        const local = index === 0 ? clamp(progress / 0.43) : clamp(reveal);
        frame.style.setProperty("--shot-zoom", String(1.035 + local * 0.035));
      });
      select(heroLookAt(progress));
    };

    const measure = () => {
      const begin = section.getBoundingClientRect().top + window.scrollY;
      const distance = Math.max(1, section.offsetHeight - sticky.offsetHeight);
      latest = clamp((window.scrollY - begin) / distance);
      isVisible = section.getBoundingClientRect().bottom > 0 && section.getBoundingClientRect().top < window.innerHeight;
      setNavTone(section.getBoundingClientRect().bottom > 72 ? "light-on-dark" : "solid");
    };

    const paintPoster = (time: number, arrival: number) => {
      const pose = fabricPoseAt(p, arrival);
      const size = host.clientHeight * 1.9 * pose.scale;
      fallback.style.width = `${size}px`;
      fallback.style.opacity = String(pose.opacity);
      fallback.style.transform = `translate3d(calc(-50% + ${pose.x * host.clientWidth}px), calc(-50% - ${pose.y * host.clientHeight}px + ${Math.sin(time * 0.8) * 3}px),0) rotate(${-pose.angle}rad)`;
    };

    // A normal, immediately usable first screen is server rendered. Only the
    // enhanced page gets a scroll track; reduced-motion visitors use the buttons.
    setMotionEnabled(!reduced);
    if (reduced) {
      current.current = 0;
      setLook(0);
      paintPhotos(0);
      window.addEventListener("scroll", measure, { passive: true });
      measure();
      return () => window.removeEventListener("scroll", measure);
    }

    const tick = (now: number) => {
      if (disposed) return;
      if (isVisible && !document.hidden) {
        const time = (now - start) / 1000;
        const arrival = clamp(time / 1.65);
        p += (latest - p) * 0.15;
        if (Math.abs(p - latest) < 0.0002) p = latest;
        if (p !== renderedProgress.current) {
          renderedProgress.current = p;
          paintPhotos(p);
        }
        if (renderer) renderer.draw(p, time, arrival);
        else paintPoster(time, arrival);
      }
      raf = requestAnimationFrame(tick);
    };

    // Photo renders are immediate, while the actual lightweight WebGL layer
    // streams in. If the device rejects WebGL, the same offline cloth render
    // is animated as an image instead.
    measure();
    p = latest;
    renderedProgress.current = p;
    paintPhotos(p);
    paintPoster(0, 0);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    const onLost = (event: Event) => {
      event.preventDefault();
      if (renderer) {
        renderer.dispose();
        renderer = undefined;
        fallback.hidden = false;
      }
    };
    host.addEventListener("webglcontextlost", onLost, true);
    void import("./fabric-renderer")
      .then(({ mountFabricRenderer }) => mountFabricRenderer(host))
      .then((instance) => {
        if (disposed) { instance.dispose(); return; }
        renderer = instance;
        renderer.draw(p, (performance.now() - start) / 1000, clamp((performance.now() - start) / 1650));
        fallback.hidden = true;
      })
      .catch(() => { /* The offline cloth render and original photography remain visible. */ });

    raf = requestAnimationFrame(tick);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      host.removeEventListener("webglcontextlost", onLost, true);
      renderer?.dispose();
      fallback.hidden = false;
    };
  }, [reduced]);

  const goTo = (index: number) => {
    const next = Math.max(0, Math.min(SHOTS.length - 1, index));
    const progress = HERO_LOOKS[next]!;
    if (reduced || !motionEnabled) {
      frames.current.forEach((frame, i) => {
        if (frame) frame.style.clipPath = i <= next ? "inset(0)" : "inset(0 100% 0 0)";
      });
      current.current = next;
      setLook(next);
      return;
    }
    if (!root.current || !stage.current) return;
    const top = root.current.getBoundingClientRect().top + window.scrollY;
    scrollToOffset(top + (root.current.offsetHeight - stage.current.offsetHeight) * progress);
  };

  return (
    <section ref={root} id="hero" aria-labelledby="hero-title" className="editorial-hero" data-motion={motionEnabled && !reduced ? "on" : "off"}>
      <div ref={stage} className="editorial-stage">
        <div className="editorial-copy">
          <p className="editorial-kicker">African print couture <span aria-hidden="true">·</span> Made in Ghana</p>
          <h1 id="hero-title" className="editorial-title">Esteem<br /><em>personified.</em></h1>
          <p className="editorial-description">Distinctive prints. Beautifully crafted silhouettes. Made for the woman who owns every room.</p>
          <a className="editorial-cta" href="#collections" onClick={(event) => { event.preventDefault(); scrollToTarget("#collections"); }}>
            Explore the collection
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </a>
          <div className="editorial-scroll" aria-hidden="true">
            <span className="editorial-scroll-line" />
            Scroll to explore
          </div>
        </div>
        <div className="editorial-visual">
          <div className="editorial-frames">
            {SHOTS.map((shot, index) => {
              const photo = PHOTOS[shot.photo];
              return (
                <div key={shot.photo} ref={(el) => { frames.current[index] = el; }} className="editorial-frame" style={{
                  clipPath: index === 0 ? "inset(0)" : "inset(0 100% 0 0)",
                  "--shot-position": shot.position, "--shot-mobile": shot.mobile,
                } as React.CSSProperties} aria-hidden={index !== look}>
                  <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 767px) 100vw, 60vw" priority={index === 0} loading={index === 0 ? undefined : "eager"} quality={90} className="editorial-shot" />
                </div>
              );
            })}
          </div>
          <div ref={fabricHost} className="editorial-fabric" aria-hidden="true">
            <div ref={poster} className="editorial-fabric-poster">
              {/* Offline render of the actual fabric geometry, transparent at the edges. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hero/fabric-poster.webp" alt="" draggable={false} />
            </div>
          </div>
          <div className="editorial-image-shade" aria-hidden="true" />
          <div className="editorial-caption">
            <div aria-live="polite" aria-atomic="true">
              <span>{SHOTS[look]!.collection}</span>
              <strong>{SHOTS[look]!.name}</strong>
            </div>
            <div className="editorial-controls" aria-label="Campaign looks">
              <button type="button" aria-label="Previous campaign look" disabled={look === 0} onClick={() => goTo(look - 1)}><Chevron direction="left" /></button>
              <button type="button" aria-label="Next campaign look" disabled={look === SHOTS.length - 1} onClick={() => goTo(look + 1)}><Chevron direction="right" /></button>
            </div>
          </div>
          <div className="editorial-look-rail" aria-label="Choose a campaign look">
            {SHOTS.map((shot, i) => <button key={shot.photo} type="button" aria-label={`Show ${shot.name}`} aria-current={look === i ? "true" : undefined} onClick={() => goTo(i)} />)}
          </div>
        </div>
      </div>
    </section>
  );
};
