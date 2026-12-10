"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FABRICS, PHOTOS } from "@/lib/assets";
import { clamp, easeInOutCubic, segment } from "@/lib/easing";
import { setNavTone } from "@/lib/nav-tone";
import { registerGsap, scrollToTarget } from "@/lib/scroll";
import { ATELIER_TIMELINE, staggerRange, stepIndexAt } from "@/lib/timeline";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { supportsWebGL } from "@/lib/webgl";
import { introState } from "../intro/introState";
import { ATELIER_STEPS } from "./steps";
import { SceneErrorBoundary } from "./SceneErrorBoundary";
import { StaticAtelier } from "./StaticAtelier";
import { atelierState, invalidateAtelier, lockAtelierProgress } from "./atelierStore";

const loadAtelierCanvas = () => import("./AtelierCanvas");
const AtelierCanvas = dynamic(loadAtelierCanvas, { ssr: false });

const INTENT_EVENTS = ["scroll", "wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * The atelier sits below the silk intro, so its WebGL context and shader compile wait for the
 * visitor's first sign of moving on. The code itself is fetched during idle time, so mounting is quick.
 */
const useScrollIntent = (enabled: boolean): boolean => {
  const [intent, setIntent] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 1200));
    idle(() => void loadAtelierCanvas());
    if (window.scrollY > 0) {
      setIntent(true);
      return;
    }
    const controller = new AbortController();
    const onIntent = () => {
      setIntent(true);
      controller.abort();
    };
    for (const type of INTENT_EVENTS) window.addEventListener(type, onIntent, { passive: true, signal: controller.signal });
    return () => controller.abort();
  }, [enabled]);
  return intent;
};

/** Scroll distance (in viewport heights) spent opening the curtain before the story starts. */
export const INTRO_LEAD_VH = 110;
const STORY_VH = 1000;
const PLEATS = 9;

type TailorNote = { readonly path: string; readonly dot: readonly [number, number]; readonly lines: readonly (readonly [string, number, number])[] };

/** Handwritten notes, in the photo's own pixel space (1170 × 1200). */
const TAILOR_NOTES: readonly TailorNote[] = [
  { path: "M548 292 C640 250 700 205 800 200", dot: [548, 292], lines: [["band collar", 812, 214]] },
  {
    path: "M530 515 C440 560 330 600 240 610",
    dot: [530, 515],
    lines: [
      ["button-through", 30, 640],
      ["placket", 60, 688],
    ],
  },
  {
    path: "M770 650 C820 690 850 720 880 740",
    dot: [770, 650],
    lines: [
      ["balloon sleeve,", 850, 790],
      ["gathered cuff", 850, 836],
    ],
  },
  {
    path: "M700 1000 C760 990 790 985 830 985",
    dot: [700, 1000],
    lines: [
      ["floor-length", 842, 998],
      ["column skirt", 842, 1044],
    ],
  },
];

type Phase = "loading" | "ready" | "static";

export const AtelierSection = () => {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("loading");
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const root = useRef<HTMLElement>(null);

  useEffect(() => setWebgl(supportsWebGL()), []);

  // Visual checkpoints: `?debug` exposes a handle to freeze the story at a progress value.
  useEffect(() => {
    const debug = process.env.NODE_ENV !== "production" || new URLSearchParams(window.location.search).has("debug");
    if (!debug) return;
    const handle = { lock: lockAtelierProgress, state: atelierState };
    Object.assign(window, { __agc: handle });
    return () => {
      Reflect.deleteProperty(window, "__agc");
    };
  }, []);

  const isStatic = reduced || webgl === false;
  const mountCanvas = useScrollIntent(webgl === true && !reduced);

  useGSAP(
    () => {
      if (isStatic || webgl === null) return;
      registerGsap();
      const section = root.current;
      if (!section) return;
      const q = gsap.utils.selector(section);
      const steps = q<HTMLElement>("[data-step]");
      const rail = q<HTMLElement>("[data-rail]");
      const canvasWrap = q<HTMLElement>("[data-canvas]")[0];
      const nightScrim = q<HTMLElement>("[data-scrim-night]")[0];
      const nightBackground = q<HTMLElement>("[data-night-bg]")[0];
      const grid = q<HTMLElement>("[data-grid]")[0];
      const runway = q<HTMLElement>("[data-runway]")[0];
      const pleats = q<HTMLElement>("[data-pleat]");
      const notePaths = q<SVGPathElement>("[data-note-path]");
      const noteMarks = q<SVGElement>("[data-note-mark]");
      const swatch = q<HTMLElement>("[data-swatch]")[0];
      const lengths = notePaths.map((path) => path.getTotalLength());
      notePaths.forEach((path, i) => {
        path.style.strokeDasharray = `${lengths[i]}`;
      });

      let currentStep = -1;
      const showStep = (index: number) => {
        if (index === currentStep) return;
        const previous = steps[currentStep];
        const next = steps[index];
        const forward = index > currentStep;
        currentStep = index;
        if (previous) {
          gsap.to(previous, { autoAlpha: 0, y: forward ? -24 : 24, duration: 0.35, ease: "power2.in", overwrite: true });
        }
        // The first step is server-rendered visible; re-fading it on hydration would repaint the LCP heading late.
        if (next && !previous && index === 0) {
          gsap.set(next, { autoAlpha: 1, y: 0 });
        } else if (next) {
          gsap.fromTo(
            next,
            { autoAlpha: 0, y: forward ? 30 : -30 },
            { autoAlpha: 1, y: 0, duration: 0.6, delay: previous ? 0.18 : 0, ease: "power3.out", overwrite: true },
          );
        }
        rail.forEach((bar, i) => bar.classList.toggle("is-on", i <= index));
      };

      const render = (p: number) => {
        showStep(stepIndexAt(p));
        const night = segment(p, ...ATELIER_TIMELINE.night);
        if (nightScrim) nightScrim.style.opacity = `${night}`;
        if (nightBackground) nightBackground.style.opacity = `${night}`;
        if (grid) grid.style.opacity = `${1 - night}`;
        section.dataset.night = night > 0.5 ? "true" : "false";
        if (canvasWrap) canvasWrap.style.opacity = `${1 - segment(p, ...ATELIER_TIMELINE.canvasOut)}`;

        const finale = p > ATELIER_TIMELINE.pleats.start - 0.005;
        if (runway) runway.style.visibility = finale ? "visible" : "hidden";
        if (finale) {
          pleats.forEach((pleat, i) => {
            pleat.style.transform = `scaleY(${easeInOutCubic(segment(p, ...staggerRange(ATELIER_TIMELINE.pleats, i)))})`;
          });
          notePaths.forEach((path, i) => {
            const drawn = easeInOutCubic(segment(p, ...staggerRange(ATELIER_TIMELINE.notes, i)));
            path.style.strokeDashoffset = `${(lengths[i] ?? 0) * (1 - drawn)}`;
          });
          const text = segment(p, ...ATELIER_TIMELINE.notesText);
          noteMarks.forEach((mark) => {
            mark.style.opacity = `${text}`;
          });
          const sw = easeInOutCubic(segment(p, ...ATELIER_TIMELINE.swatch));
          if (swatch) {
            swatch.style.opacity = `${sw}`;
            swatch.style.transform = `rotate(${-7 - (1 - sw) * 20}deg) scale(${0.6 + sw * 0.4})`;
          }
        }
        atelierState.target = p;
        invalidateAtelier();
      };

      const story = ScrollTrigger.create({
        trigger: section,
        start: () => `top+=${(window.innerHeight * INTRO_LEAD_VH) / 100} top`,
        end: "bottom bottom",
        invalidateOnRefresh: true,
        onUpdate: (self) => render(clamp(self.progress)),
        onRefresh: (self) => render(clamp(self.progress)),
      });

      const visibility = ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => {
          atelierState.active = self.isActive;
          invalidateAtelier();
        },
      });

      // The nav reads light text while the room is dark, dark text on kraft.
      const tone = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom top+=72",
        onUpdate: () => setNavTone(section.dataset.night === "true" ? "light-on-dark" : "dark-on-light"),
        onLeave: () => setNavTone("solid"),
        onEnterBack: () => setNavTone("dark-on-light"),
      });

      // Ambient motion waits for the curtain, so the silk and the scene never both animate.
      const ambient = () => {
        atelierState.ambient = introState.progress >= 1;
      };
      introState.listeners.add(ambient);
      ambient();
      render(clamp(story.progress));

      return () => {
        introState.listeners.delete(ambient);
        story.kill();
        visibility.kill();
        tone.kill();
      };
    },
    { scope: root, dependencies: [isStatic, webgl] },
  );

  if (isStatic) return <StaticAtelier leadIn={!reduced} />;

  return (
    <section
      ref={root}
      id="atelier"
      aria-label="Inside the atelier: how a Dara dress is made"
      className="group/atelier relative"
      style={{ height: `${INTRO_LEAD_VH + STORY_VH}vh` }}
      data-night="false"
    >
      <div className="sticky top-0 grid h-svh grid-cols-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-[#d8c29c] px-4 pt-[76px] pb-[64px] md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:grid-rows-1 md:items-center md:gap-[2vw] md:px-[5vw] md:pt-[84px] md:pb-10">
        {/* Static kraft table: shown until the scene streams in */}
        <div data-grid aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(90,60,30,.08)_0_1px,transparent_1px_40px),repeating-linear-gradient(90deg,rgba(90,60,30,.08)_0_1px,transparent_1px_40px)]" />
          <div className="paper-noise absolute inset-0 opacity-25 mix-blend-multiply" />
        </div>

        <div data-night-bg aria-hidden className="pointer-events-none absolute inset-0 bg-[#2a070d] opacity-0" />

        <div data-canvas aria-hidden className="absolute inset-0 transition-opacity duration-700" style={{ opacity: phase === "ready" ? 1 : 0 }}>
          {webgl && mountCanvas && (
            <SceneErrorBoundary onError={() => setWebgl(false)}>
              <AtelierCanvas onReady={() => setPhase("ready")} />
            </SceneErrorBoundary>
          )}
        </div>

        {/* Legibility scrims: kraft by day, wine at night (cross-faded) */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(214,192,154,.97)_0%,rgba(214,192,154,.85)_30%,rgba(214,192,154,0)_52%)] md:bg-[linear-gradient(90deg,rgba(214,192,154,.94)_0%,rgba(214,192,154,.62)_30%,rgba(214,192,154,0)_56%)]" />
        <div
          data-scrim-night
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(0deg,rgba(42,7,13,.97)_0%,rgba(42,7,13,.85)_30%,rgba(42,7,13,0)_52%)] opacity-0 md:bg-[linear-gradient(90deg,rgba(42,7,13,.94)_0%,rgba(42,7,13,.62)_30%,rgba(42,7,13,0)_56%)]"
        />

        <Runway />

        <ol className="relative z-10 row-start-2 h-[232px] md:row-start-1 md:h-[360px]" aria-label="How a Dara dress is made">
          {ATELIER_STEPS.map((step, i) => (
            <li
              key={step.title}
              data-step
              className="invisible absolute inset-0 flex flex-col justify-center gap-2.5 opacity-0 md:gap-4"
              style={i === 0 ? { visibility: "visible", opacity: 1 } : undefined}
            >
              <p className="text-[13px] font-semibold tracking-[0.04em] text-tan group-data-[night=true]/atelier:text-gold">{step.kicker}</p>
              <h2 className="text-[clamp(34px,10vw,48px)] text-deep group-data-[night=true]/atelier:text-paper md:text-[clamp(40px,5vw,72px)]">
                {step.title}
              </h2>
              <p className="max-w-[420px] text-[15px] leading-relaxed text-[#4a3a30] group-data-[night=true]/atelier:text-[#e9d9bf] md:text-[17px]">
                {step.body}
              </p>
              {step.note && <p className="font-hand text-2xl text-wine group-data-[night=true]/atelier:text-gold">{step.note}</p>}
              {step.cta && (
                <button
                  type="button"
                  onClick={() => scrollToTarget("#colours")}
                  className="mt-1 inline-flex min-h-12 items-center self-start bg-gold px-6 text-sm font-semibold tracking-[0.03em] text-night transition-[background-color,transform] duration-200 hover:bg-gold-light active:scale-[0.97]"
                >
                  {step.cta}
                </button>
              )}
            </li>
          ))}
        </ol>

        <div aria-hidden className="absolute bottom-6 left-4 z-10 flex gap-2 md:bottom-8 md:left-[5vw]">
          {ATELIER_STEPS.map((step, i) => (
            <span
              key={step.title}
              data-rail
              className={`h-[3px] w-7 bg-deep/20 transition-colors duration-300 group-data-[night=true]/atelier:bg-[#6a2a33] [&.is-on]:bg-wine group-data-[night=true]/atelier:[&.is-on]:bg-gold ${i === 0 ? "is-on" : ""}`}
            />
          ))}
        </div>

        {phase === "loading" && webgl && (
          <div role="status" className="absolute right-4 bottom-6 z-10 flex items-center gap-3 text-xs font-semibold text-tan md:right-[5vw] md:bottom-8">
            <span className="relative h-[2px] w-24 overflow-hidden bg-tan/20">
              <span className="absolute inset-y-0 left-0 w-1/3 animate-[loading-bar_1.2s_ease-in-out_infinite] bg-wine" />
            </span>
            Preparing the atelier…
          </div>
        )}
      </div>
    </section>
  );
};

/** Stage 6: the real photo opens in pleats, then tailor's notes are written on it. */
const Runway = () => (
  <div
    data-runway
    role="img"
    aria-label="Model wearing the finished Dara Girlie Dress in patchwork print, annotated with tailor's notes"
    className="invisible relative z-[5] row-start-1 mx-auto aspect-[1170/1200] h-full max-h-full max-w-full self-center md:col-start-2 md:h-[min(calc(100svh-140px),780px)]"
  >
    <div className="absolute inset-0">
      {Array.from({ length: PLEATS }, (_, i) => (
        <div
          key={i}
          data-pleat
          className="absolute inset-y-0 overflow-hidden will-change-transform"
          style={{
            left: `${(i * 100) / PLEATS}%`,
            width: `calc(${100 / PLEATS}% + 1px)`,
            transform: "scaleY(0)",
            transformOrigin: i % 2 ? "50% 100%" : "50% 0%",
          }}
        >
          <Image
            src={PHOTOS.daraPatchwork.src}
            alt=""
            width={PHOTOS.daraPatchwork.width}
            height={PHOTOS.daraPatchwork.height}
            sizes="(max-width: 768px) 100vw, 55vw"
            className="absolute top-0 h-full max-w-none object-cover"
            style={{ width: `${PLEATS * 100}%`, left: `${-i * 100}%` }}
          />
          {/* A soft fold shadow on each pleat edge */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,.10),transparent_30%,transparent_70%,rgba(0,0,0,.06))]" />
        </div>
      ))}
    </div>
    <svg viewBox="0 0 1170 1200" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
      {TAILOR_NOTES.map((note) => (
        <g key={note.path}>
          <path data-note-path d={note.path} fill="none" stroke="#7B1424" strokeWidth={3.5} strokeLinecap="round" />
          <circle data-note-mark cx={note.dot[0]} cy={note.dot[1]} r={7} fill="#7B1424" opacity={0} />
          {note.lines.map(([text, x, y]) => (
            <text key={text} data-note-mark x={x} y={y} opacity={0} className="fill-wine font-hand text-[54px] font-semibold md:text-[46px]">
              {text}
            </text>
          ))}
        </g>
      ))}
    </svg>
    <div data-swatch className="absolute bottom-[6%] -left-[2%] w-[26%] opacity-0 md:-left-[6%] md:w-[22%]" style={{ transform: "rotate(-27deg) scale(.6)" }}>
      <div className="relative aspect-square shadow-[0_10px_20px_rgba(0,0,0,.4)]">
        <Image src={FABRICS.patch} alt="" fill sizes="160px" className="object-cover" />
        <span className="absolute -top-2.5 left-[30%] h-[22px] w-[40%] rotate-[4deg] bg-[rgba(240,228,200,.78)]" />
      </div>
      <span className="mt-1 block font-hand text-[clamp(16px,2.2vw,24px)] font-semibold whitespace-nowrap text-gold">Dara · patchwork</span>
    </div>
  </div>
);
