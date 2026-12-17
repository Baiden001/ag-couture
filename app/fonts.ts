import localFont from "next/font/local";

// The existing brand typefaces, served locally so the visual works without a
// font-service request (and builds also work in offline environments).
export const cormorant = localFont({
  src: [
    { path: "./font-assets/cormorant-garamond-latin-wght-normal.woff2", weight: "300 700", style: "normal" },
    { path: "./font-assets/cormorant-garamond-latin-wght-italic.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-cormorant",
  display: "swap",
});

export const montserrat = localFont({
  src: "./font-assets/montserrat-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-montserrat",
  display: "swap",
});

export const caveat = localFont({
  src: "./font-assets/caveat-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-caveat",
  display: "swap",
  preload: false,
});
