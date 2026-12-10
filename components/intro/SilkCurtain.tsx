"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { clamp, easeInOutCubic, segment } from "@/lib/easing";
import { registerGsap } from "@/lib/scroll";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { Logo } from "../brand/Logo";
import { setIntroProgress } from "./introState";
import { LOGO_REVEAL_VIEWBOX, LogoReveal } from "./LogoReveal";
import { createSilkRenderer, type SilkRenderer } from "./silkShader";

/** Scroll distance of the curtain, in viewport heights (matches the atelier's lead). */
const CURTAIN_VH = 1.1;
const DUST_COUNT = 22;

const DUST = Array.from({ length: DUST_COUNT }, (_, i) => ({
  left: (i * 47) % 100,
  duration: 9 + ((i * 7) % 9),
  delay: -((i * 1.3) % 12),
  scale: 0.5 + (i % 4) * 0.3,
}));

const FALLBACK_SILK = "radial-gradient(120% 80% at 30% 20%, #9b2a2e 0, #5c1016 45%, #2e070b 100%)";

const IntroMeta = () => (
  <div className="intro-meta absolute right-[max(4vw,18px)] bottom-7 left-[max(4vw,18px)] flex items-end justify-between gap-4 text-[13px] font-medium text-[#f1ddba]">
    <p>
      <span className="block font-display text-[22px] leading-[1.1] font-medium text-[#fbf1df] italic">The Dara Collection</span>
      African print couture · Made in Ghana
    </p>
    <p className="flex shrink-0 items-center gap-2.5 font-semibold">
      <span aria-hidden className="relative h-[34px] w-[22px] rounded-xl border-[1.5px] border-current">
        <span className="wheel-dot absolute top-[7px] left-1/2 -ml-[1.5px] h-[7px] w-[3px] rounded-sm bg-current" />
      </span>
      <span className="max-sm:sr-only">Scroll to open the atelier</span>
    </p>
  </div>
);

/** Reduced motion: the curtain is already open — a still wine band with the static logo. */
const StaticIntro = () => (
  <header className="relative grid h-[88svh] place-items-center overflow-hidden" style={{ background: FALLBACK_SILK }}>
    <div className="grain pointer-events-none absolute inset-[-50%] opacity-15 mix-blend-overlay" />
    <Logo tone="brand" className="relative w-[min(70vw,420px)] drop-shadow-[0_18px_30px_rgba(20,0,4,.45)]" />
    <IntroMeta />
  </header>
);

/**
 * The opening: live satin silk, the logo drawing itself and gold dust. On
 * scroll the silk parts like curtains from the centre while the logo flies
 * into the nav, turning from cream to wine.
 */
export const SilkCurtain = () => {
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      if (reduced) return;
      registerGsap();
      const curtain = root.current?.querySelector<HTMLElement>("[data-curtain]");
      const logo = logoRef.current;
      const tilt = tiltRef.current;
      const canvas = canvasRef.current;
      if (!curtain || !logo || !tilt || !canvas) return;
      const hems = root.current?.querySelectorAll<HTMLElement>("[data-hem]") ?? [];
      const shades = root.current?.querySelectorAll<HTMLElement>("[data-shade]") ?? [];
      const cream = logo.querySelector<SVGGElement>("[data-logo-cream]");
      const wine = logo.querySelector<SVGGElement>("[data-logo-wine]");
      const sheen = logo.querySelector<SVGGElement>("[data-logo-sheen]");
      const stitch = logo.querySelector<SVGPathElement>("[data-logo-stitch]");
      const nav = document.getElementById("site-nav");
      const navLogo = document.getElementById("nav-logo");

      // --- silk ---------------------------------------------------------------
      let silk: SilkRenderer | null = null;
      try {
        silk = createSilkRenderer(canvas);
        canvas.style.opacity = "1";
      } catch {
        silk = null; // the CSS gradient underneath stays visible
      }
      const light = { x: 0.62, y: 0.7, tx: 0.62, ty: 0.7, pointer: false };
      let open = 0;
      const tick = (time: number) => {
        if (!silk || open >= 1 || document.hidden) return;
        if (!light.pointer) {
          light.tx = 0.55 + Math.sin(time * 0.35) * 0.22;
          light.ty = 0.62 + Math.cos(time * 0.27) * 0.16;
        }
        light.x += (light.tx - light.x) * 0.06;
        light.y += (light.ty - light.y) * 0.06;
        silk.render(time, light.x, light.y);
      };
      gsap.ticker.add(tick);

      const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      const onPointer = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        light.pointer = true;
        light.tx = event.clientX / window.innerWidth;
        light.ty = 1 - event.clientY / window.innerHeight;
        if (open < 0.05) {
          const rx = (event.clientY / window.innerHeight - 0.5) * -10;
          const ry = (event.clientX / window.innerWidth - 0.5) * 14;
          tilt.style.transform = `rotateY(${ry}deg) rotateX(${rx}deg)`;
        }
      };
      if (finePointer) window.addEventListener("pointermove", onPointer, { passive: true });
      const onResize = () => silk?.resize();
      window.addEventListener("resize", onResize);

      // --- curtain + logo handoff --------------------------------------------
      const layout = { width: 0, height: 0, startX: 0, startY: 0 };
      const measure = () => {
        layout.width = Math.min(window.innerWidth * (window.innerWidth < 600 ? 0.74 : 0.5), 470);
        layout.height = (layout.width * LOGO_REVEAL_VIEWBOX.height) / LOGO_REVEAL_VIEWBOX.width;
        layout.startX = (window.innerWidth - layout.width) / 2;
        layout.startY = window.innerHeight * 0.46 - layout.height * 0.5;
        logo.style.width = `${layout.width}px`;
      };

      const apply = (q: number) => {
        open = q;
        setIntroProgress(q);
        const parted = easeInOutCubic(segment(q, 0.06, 0.78));
        const left = 50 * (1 - parted);
        const right = 50 + 50 * parted;
        curtain.style.clipPath =
          parted > 0 ? `polygon(0% 0%, ${left}% 0%, ${left}% 100%, ${right}% 100%, ${right}% 0%, 100% 0%, 100% 100%, 0% 100%)` : "none";
        curtain.style.visibility = q >= 1 ? "hidden" : "visible";
        const edgesOn = parted > 0 && q < 1 ? "1" : "0";
        hems.forEach((hem, i) => {
          hem.style.opacity = edgesOn;
          hem.style.transform = `translateX(${(i === 0 ? left : right) * window.innerWidth * 0.01 - 1}px)`;
        });
        shades.forEach((shade, i) => {
          shade.style.opacity = edgesOn;
          shade.style.transform = `translateX(${(i === 0 ? left : right) * window.innerWidth * 0.01 - (i === 0 ? 90 : 0)}px)`;
        });

        // Logo: centred → nav slot, shrinking; cream → wine.
        const slot = navLogo?.getBoundingClientRect();
        const flight = easeInOutCubic(segment(q, 0.08, 0.62));
        const targetX = slot?.left ?? 16;
        const targetY = slot?.top ?? 14;
        // An arc, not a diagonal: it rises and shrinks first, then glides into the nav.
        const across = flight ** 1.7;
        const up = 1 - (1 - flight) ** 1.7;
        const scale = 1 + ((slot?.width ?? 50) / layout.width - 1) * up;
        logo.style.transform = `translate3d(${layout.startX + (targetX - layout.startX) * across}px, ${layout.startY + (targetY - layout.startY) * up}px, 0) scale(${scale})`;
        const toWine = segment(q, 0.22, 0.46);
        wine?.setAttribute("opacity", `${toWine}`);
        if (cream) cream.style.opacity = `${1 - toWine}`;
        if (sheen) sheen.style.visibility = q > 0.2 ? "hidden" : "visible";
        if (stitch) stitch.style.opacity = `${1 - segment(q, 0.05, 0.25)}`;
        if (q > 0.05) tilt.style.transform = "none";

        const handedOff = q >= 0.66;
        logo.style.visibility = handedOff ? "hidden" : "visible";
        if (navLogo) navLogo.style.opacity = handedOff ? "1" : "0";
        if (nav) {
          nav.style.opacity = `${segment(q, 0.55, 0.9)}`;
          nav.style.pointerEvents = q > 0.6 ? "auto" : "none";
        }
      };

      measure();
      const trigger = ScrollTrigger.create({
        start: 0,
        end: () => window.innerHeight * CURTAIN_VH,
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          measure();
          apply(clamp(self.progress));
        },
        onUpdate: (self) => apply(clamp(self.progress)),
      });
      apply(clamp(trigger.progress));

      return () => {
        gsap.ticker.remove(tick);
        window.removeEventListener("pointermove", onPointer);
        window.removeEventListener("resize", onResize);
        trigger.kill();
        silk?.dispose();
      };
    },
    { scope: root, dependencies: [reduced] },
  );

  if (reduced) return <StaticIntro />;

  return (
    <div ref={root}>
      <div data-curtain aria-hidden className="fixed inset-0 z-40 bg-[#4a0b12] will-change-[clip-path]">
        <div className="absolute inset-0" style={{ background: FALLBACK_SILK }} />
        <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full opacity-0 transition-opacity duration-700" />
        <div className="grain pointer-events-none absolute inset-[-50%] opacity-[0.13] mix-blend-overlay" />
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {DUST.map((mote, i) => (
            <i
              key={i}
              className="dust-mote absolute -bottom-2.5 block h-[3px] w-[3px] rounded-full bg-[#f1d9a6] shadow-[0_0_10px_2px_rgba(241,217,166,.6)]"
              style={
                {
                  left: `${mote.left}%`,
                  animationDuration: `${mote.duration}s`,
                  animationDelay: `${mote.delay}s`,
                  "--s": mote.scale,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
        <IntroMeta />
      </div>
      {/* Inner shadows and gold hems on the parting edges */}
      <div data-shade aria-hidden className="pointer-events-none fixed top-0 bottom-0 left-0 z-[41] w-[90px] bg-[linear-gradient(90deg,transparent,rgba(20,0,4,.55))] opacity-0" />
      <div data-shade aria-hidden className="pointer-events-none fixed top-0 bottom-0 left-0 z-[41] w-[90px] bg-[linear-gradient(270deg,transparent,rgba(20,0,4,.55))] opacity-0" />
      <div data-hem aria-hidden className="pointer-events-none fixed top-0 bottom-0 left-0 z-[41] w-0.5 bg-[linear-gradient(#E8C98A,#b8913f,#E8C98A)] opacity-0 shadow-[0_0_18px_rgba(232,201,138,.55)]" />
      <div data-hem aria-hidden className="pointer-events-none fixed top-0 bottom-0 left-0 z-[41] w-0.5 bg-[linear-gradient(#E8C98A,#b8913f,#E8C98A)] opacity-0 shadow-[0_0_18px_rgba(232,201,138,.55)]" />
      <LogoReveal ref={logoRef} tiltRef={tiltRef} />
    </div>
  );
};
