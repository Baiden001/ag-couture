import { MODEL_CREDITS } from "@/lib/assets";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/lib/contact";
import { Logo } from "../brand/Logo";

export const Footer = () => (
  <footer id="contact" className="overflow-hidden bg-night px-4 pt-16 pb-7 text-[#e9d9bf] md:px-[5vw]">
    <div className="mx-auto grid max-w-[1240px] gap-9 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr]">
      <div>
        <Logo className="w-[120px] text-gold-light" />
        <p className="mt-3.5 max-w-[300px] text-sm">African print couture designed in Ghana, for women who wear their confidence.</p>
      </div>
      <div>
        <h3 className="mb-3 font-sans text-xs font-bold tracking-[0.14em] text-gold">ORDER &amp; ENQUIRIES</h3>
        {/* TODO(client): real contact details */}
        <p className="mb-2 text-sm">WhatsApp: add WhatsApp number</p>
        <p className="mb-2 text-sm">Email: add email address</p>
        <p className="mb-2 text-sm">Studio: add location, Ghana</p>
      </div>
      <div>
        <h3 className="mb-3 font-sans text-xs font-bold tracking-[0.14em] text-gold">FOLLOW</h3>
        <p className="mb-2 text-sm">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
            Instagram · @{INSTAGRAM_HANDLE}
          </a>
        </p>
        <p className="mb-2 text-sm">TikTok · @{INSTAGRAM_HANDLE}</p>
        <p className="mb-2 text-sm">Facebook · @{INSTAGRAM_HANDLE}</p>
      </div>
    </div>
    <div className="mx-auto mt-10 flex max-w-[1240px] flex-wrap justify-between gap-2.5 border-t border-[#4a2229] pt-5 text-[13px] text-[#bfa98e]">
      <span>© 2026 AG Couture</span>
      <span>Esteem personified.</span>
    </div>
    <details className="mx-auto mt-4 max-w-[1240px] text-xs text-[#bfa98e]">
      <summary className="cursor-pointer select-none">3D atelier credits</summary>
      <ul className="mt-2 space-y-1">
        {MODEL_CREDITS.map((credit) => (
          <li key={credit.url}>
            <a href={credit.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {credit.work}
            </a>{" "}
            by {credit.author}, {credit.licence}
          </li>
        ))}
        <li>Fabric, oak and studio light scans: Poly Haven, CC0</li>
      </ul>
    </details>
    <Logo showTagline={false} decorative className="pointer-events-none mx-auto mt-10 block w-[min(560px,80vw)] text-[#3a1219]" />
  </footer>
);
