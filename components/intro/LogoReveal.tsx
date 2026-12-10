import type { Ref } from "react";
import { LOGO_PATHS } from "../brand/Logo";

/** Width/height of the revealed logo, including the stitch line under it. */
export const LOGO_REVEAL_VIEWBOX = { width: 410, height: 452 } as const;

type LogoRevealProps = {
  readonly ref?: Ref<HTMLDivElement>;
  readonly tiltRef?: Ref<SVGSVGElement>;
};

/**
 * The logo drawing itself (pure CSS, so it starts on first paint):
 * gold outline → fill → "COUTURE" rises → tagline settles → stitch line →
 * a diagonal sheen every ~6s. The wine layer is cross-faded in on scroll.
 */
export const LogoReveal = ({ ref, tiltRef }: LogoRevealProps) => (
  <div
    ref={ref}
    role="img"
    aria-label="AG Couture — Esteem Personified"
    className="pointer-events-none fixed top-0 left-0 z-[55] origin-top-left will-change-transform"
    data-logo-reveal
  >
    <div className="[perspective:900px]">
      <svg
        ref={tiltRef}
        viewBox={`0 0 ${LOGO_REVEAL_VIEWBOX.width} ${LOGO_REVEAL_VIEWBOX.height}`}
        className="logo-reveal block h-auto w-full overflow-visible drop-shadow-[0_18px_30px_rgba(20,0,4,.45)] transition-transform duration-300 ease-out"
        aria-hidden
      >
        <defs>
          <path id="lr-ag" d={LOGO_PATHS.monogram} fillRule="evenodd" />
          <path id="lr-co" d={LOGO_PATHS.wordmark} fillRule="evenodd" />
          <path id="lr-tg" d={LOGO_PATHS.tagline} fillRule="evenodd" />
          <linearGradient id="lr-ag-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="292">
            <stop offset={160 / 292} stopColor="#FFFFFF" />
            <stop offset={160 / 292} stopColor="#F6E6CF" />
          </linearGradient>
          <linearGradient id="lr-sheen" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#FFF3D6" stopOpacity="0" />
            <stop offset=".5" stopColor="#FFF3D6" stopOpacity=".9" />
            <stop offset="1" stopColor="#FFF3D6" stopOpacity="0" />
          </linearGradient>
          <clipPath id="lr-clip">
            <use href="#lr-ag" />
            <use href="#lr-co" />
          </clipPath>
        </defs>
        <g data-logo-cream>
          <path className="ag" d={LOGO_PATHS.monogram} fillRule="evenodd" fill="url(#lr-ag-fill)" pathLength={1} />
          <use className="co" href="#lr-co" fill="#F6E6CF" />
          <use className="tg" href="#lr-tg" fill="#F1DDBA" />
        </g>
        <g data-logo-wine fill="#7B1424" opacity={0}>
          <use href="#lr-ag" />
          <use href="#lr-co" />
          <use href="#lr-tg" />
        </g>
        <g data-logo-sheen className="sheen-wrap" clipPath="url(#lr-clip)" style={{ mixBlendMode: "screen" }}>
          <rect className="sheen-bar" x="0" y="0" width="150" height="380" fill="url(#lr-sheen)" />
        </g>
        <path data-logo-stitch className="st" d="M28 438 H382" stroke="#E8C98A" strokeWidth={1.6} strokeDasharray="7 5" fill="none" />
      </svg>
    </div>
  </div>
);
