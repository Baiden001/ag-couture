"use client";

import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { NAV_ID } from "@/lib/nav-tone";
import { registerGsap } from "@/lib/scroll";
import { Logo } from "../brand/Logo";

const LINKS = [
  { href: "#colours", label: "The Dara" },
  { href: "#collections", label: "Collections" },
  { href: "#shop", label: "Shop" },
  { href: "#lookbook", label: "Lookbook" },
  { href: "#contact", label: "Contact" },
] as const;

/**
 * Fixed bar: transparent over the atelier (dark or light text by what's
 * underneath), solid with a blur after it. Gold reading-progress on top.
 */
export const Nav = () => {
  const bar = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    registerGsap();
    const progress = bar.current;
    if (!progress) return;
    const trigger = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        progress.style.transform = `scaleX(${self.progress})`;
      },
    });
    return () => trigger.kill();
  });

  return (
    <>
      <div ref={bar} aria-hidden className="fixed top-0 left-0 z-[60] h-[3px] w-full origin-left scale-x-0 bg-gold" />
      <header
        id={NAV_ID}
        data-tone="light-on-dark"
        className="group/nav fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-[max(4vw,16px)] py-3 text-ink transition-[background-color,color,box-shadow,backdrop-filter] duration-300 data-[tone=light-on-dark]:bg-[#241117]/95 data-[tone=light-on-dark]:text-[#f3e3c3] data-[tone=light-on-dark]:border-b data-[tone=light-on-dark]:border-[#f6efe4]/10 data-[tone=light-on-dark]:backdrop-blur-sm data-[tone=solid]:bg-[rgba(251,246,239,.92)] data-[tone=solid]:shadow-[0_1px_0_#e6d9c8] data-[tone=solid]:backdrop-blur-md"
      >
        <a href="#top" aria-label="AG Couture — back to top" className="flex items-center gap-2.5">
          <span id="nav-logo" className="block h-[50px] w-[55px] transition-opacity duration-200">
            <Logo
              showTagline={false}
              label="AG Couture"
              className="h-full w-full text-wine transition-colors duration-300 group-data-[tone=light-on-dark]/nav:text-gold"
            />
          </span>
          <span className="flex flex-col text-[13px] leading-tight font-bold tracking-[0.2em] max-[380px]:hidden">
            AG COUTURE
            <small className="text-[8px] font-medium tracking-[0.22em] opacity-80">ESTEEM PERSONIFIED</small>
          </span>
        </a>
        <nav aria-label="Main" className="hidden gap-7 text-[13px] font-semibold md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="relative py-2 after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100">
              {link.label}
            </a>
          ))}
        </nav>
        <a
          href="#shop"
          className="inline-flex min-h-11 items-center bg-wine px-[18px] text-[13px] font-semibold tracking-[0.03em] text-[#fbf6ef] transition-[background-color,transform] duration-200 hover:bg-deep active:scale-[0.97]"
        >
          Shop now
        </a>
      </header>
    </>
  );
};
