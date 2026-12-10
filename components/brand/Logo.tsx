import { useId } from "react";
import logoPaths from "@/lib/logo-paths.json";

export const LOGO_PATHS = {
  monogram: logoPaths.ag,
  wordmark: logoPaths.couture,
  tagline: logoPaths.tag,
} as const;

/** The AG monogram is white above the G's crossbar (y ≈ 160) and cream below. */
const MONOGRAM_SPLIT = 160 / 292;

type LogoProps = {
  readonly className?: string;
  /** "brand": white/cream monogram; otherwise a single colour via `currentColor`. */
  readonly tone?: "brand" | "mono";
  readonly showTagline?: boolean;
  readonly label?: string;
  /** Purely decorative: hidden from assistive tech. */
  readonly decorative?: boolean;
};

export const Logo = ({
  className,
  tone = "mono",
  showTagline = true,
  label = "AG Couture — Esteem Personified",
  decorative = false,
}: LogoProps) => {
  const gradientId = useId();
  const isBrand = tone === "brand";
  const height = showTagline ? 410 : 372;
  return (
    <svg
      viewBox={`0 0 410 ${height}`}
      className={className}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      {isBrand && (
        <defs>
          <linearGradient id={gradientId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="292">
            <stop offset={MONOGRAM_SPLIT} stopColor="#FFFFFF" />
            <stop offset={MONOGRAM_SPLIT} stopColor="#F6E6CF" />
          </linearGradient>
        </defs>
      )}
      <path d={LOGO_PATHS.monogram} fillRule="evenodd" fill={isBrand ? `url(#${gradientId})` : "currentColor"} />
      <path d={LOGO_PATHS.wordmark} fillRule="evenodd" fill={isBrand ? "#F6E6CF" : "currentColor"} />
      {showTagline && <path d={LOGO_PATHS.tagline} fillRule="evenodd" fill={isBrand ? "#F1DDBA" : "currentColor"} />}
    </svg>
  );
};
