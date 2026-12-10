import Image from "next/image";
import { ATELIER_STILLS, FABRICS, PHOTOS } from "@/lib/assets";
import { ATELIER_STEPS } from "./steps";

/**
 * The atelier without WebGL or motion: each stage as a rendered still beside
 * its text, then the finished dress. Same story, no scrubbing.
 * `leadIn`: the silk curtain is still opening over the first screen, so the header gets that much room.
 */
export const StaticAtelier = ({ leadIn = false }: { readonly leadIn?: boolean }) => {
  const [intro, ...stages] = ATELIER_STEPS;
  const finale = stages[stages.length - 1];
  const making = stages.slice(0, -1);
  return (
    <section id="atelier" aria-label="Inside the atelier: how a Dara dress is made" className="bg-[#d8c29c] px-4 pt-28 pb-20 md:px-[5vw]">
      <div className="mx-auto max-w-[1240px]">
        {intro && (
          <header className={`mb-14 max-w-[640px] ${leadIn ? "flex min-h-[110svh] flex-col justify-center" : ""}`}>
            <p className="text-[13px] font-semibold text-tan">{intro.kicker}</p>
            <h2 className="mt-3 text-[clamp(40px,5vw,72px)] text-deep">{intro.title}</h2>
            <p className="mt-4 text-[17px] text-[#4a3a30]">Follow one Dara dress, from a bolt of fabric to the woman wearing it.</p>
          </header>
        )}
        <ol className="grid gap-x-8 gap-y-14 md:grid-cols-2">
          {making.map((step, i) => (
            <li key={step.title} className="grid gap-4">
              <div className="relative aspect-[4/3] overflow-hidden bg-[#c9b088]">
                {ATELIER_STILLS[i] && (
                  <Image src={ATELIER_STILLS[i]} alt={`${step.title} — ${step.body}`} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
                )}
              </div>
              <div>
                <p className="text-[13px] font-semibold text-tan">{step.kicker}</p>
                <h3 className="mt-1 text-[clamp(30px,3.4vw,44px)] text-deep">{step.title}</h3>
                <p className="mt-2 max-w-[460px] text-[16px] text-[#4a3a30]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        {finale && (
          <div className="mt-20 grid items-center gap-10 bg-night p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:p-12">
            <div>
              <p className="text-[13px] font-semibold text-gold">{finale.kicker}</p>
              <h3 className="mt-2 text-[clamp(36px,4.4vw,60px)] text-paper">{finale.title}</h3>
              <p className="mt-3 max-w-[420px] text-[#e9d9bf]">{finale.body}</p>
              <ul className="mt-6 grid gap-1 font-hand text-2xl text-gold">
                <li>band collar</li>
                <li>button-through placket</li>
                <li>balloon sleeve, gathered cuff</li>
                <li>floor-length column skirt</li>
              </ul>
              <a href="#colours" className="mt-6 inline-flex min-h-12 items-center bg-gold px-6 text-sm font-semibold text-night">
                {finale.cta}
              </a>
            </div>
            <div className="relative">
              <Image
                src={PHOTOS.daraPatchwork.src}
                alt={PHOTOS.daraPatchwork.alt}
                width={PHOTOS.daraPatchwork.width}
                height={PHOTOS.daraPatchwork.height}
                sizes="(max-width: 768px) 100vw, 55vw"
                className="h-auto w-full"
              />
              <div className="absolute bottom-[6%] left-[-3%] w-[24%] -rotate-[7deg]">
                <div className="relative aspect-square shadow-[0_10px_20px_rgba(0,0,0,.4)]">
                  <Image src={FABRICS.patch} alt="Swatch of the patchwork print" fill sizes="140px" className="object-cover" />
                </div>
                <span className="mt-1 block font-hand text-xl text-gold">Dara · patchwork</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
