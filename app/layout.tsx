import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { caveat, cormorant, montserrat } from "./fonts";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "AG Couture — Esteem Personified",
  description:
    "African print couture, designed and sewn in Ghana. Follow one Dara dress from the cutting table to you, then shop the Dara, Oyoe and Tando collections.",
  openGraph: {
    title: "AG Couture — Esteem Personified",
    description: "African print couture, made in Ghana.",
    images: ["/img/dara-patchwork.jpg"],
  },
};

export const viewport: Viewport = {
  themeColor: "#4A0B15",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const RootLayout = ({ children }: { children: ReactNode }) => (
  <html lang="en" className={`${cormorant.variable} ${montserrat.variable} ${caveat.variable}`}>
    <body>{children}</body>
  </html>
);

export default RootLayout;
