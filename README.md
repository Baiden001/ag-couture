# AG Couture — Esteem Personified

The website for AG Couture, the Ghanaian African-print fashion brand ([@ag.couture_estp](https://www.instagram.com/ag.couture_estp)).

It opens on a scroll-directed fashion editorial composed of the brand’s original campaign photographs. A physically shaded, textured 3D textile sweeps over the cuts between the Dara Patchwork, Dara Ember and Oyoe Monochrome looks. The Dara fabric-detail spread, editorial collections, shop, full-screen lookbook and mailing list follow. The previous silk-curtain and 3D atelier components are preserved but no longer mounted.

Built with Next.js (App Router), TypeScript, Tailwind, three.js / React Three Fiber, GSAP and Lenis.

## Run it

You need Node 20+ and pnpm.

```bash
pnpm install
```

```bash
pnpm dev
```

Then open http://localhost:3000.

Before shipping, run the checks:

```bash
pnpm typecheck && pnpm test && pnpm build
```

## Things the client still needs to fill in

Nothing on the site invents prices, reviews or numbers. These are placeholders until the real details arrive:

| What | Where | Today |
|---|---|---|
| WhatsApp number for orders | `lib/contact.ts` → `WHATSAPP_NUMBER` | `233000000000` (digits only, country code first, e.g. `233201234567`) |
| Prices | `lib/products.ts` → `priceGhs` on each product | `null`, shown as "GH₵ —" |
| Contact details in the footer | `components/sections/Footer.tsx` | placeholder text |
| Mailing-list sign-up | `components/sections/Join.tsx` | validates the email but doesn't send it anywhere yet; connect a provider (Mailchimp, Brevo, …) through a Next.js route handler |

`grep -rn "TODO(" app components lib` lists all of them.

### Setting prices

Products are built with a small helper that sets `priceGhs: null`. To price one, override it in the list:

```ts
{ ...product("dara-patchwork", "Dara Girlie Dress", "Patchwork", "Dara", "daraPatchwork"), priceGhs: 850 },
```

The shop formats it as `GH₵ 850`.

## Swapping photos

All photos live in `public/img/` and are listed once in `lib/assets.ts`. To use a new photo:

1. Put the file in `public/img/` (JPG is fine; Next.js serves AVIF/WebP versions automatically).
2. In `lib/assets.ts`, change the path, the **real pixel width and height**, and the alt text.

Width and height matter: they reserve space so the page doesn't jump while images load. Alt text should describe the garment for someone who can't see it.

- `PHOTOS` holds the product, collection and lookbook photos. The editorial shot list in `components/hero/EditorialHero.tsx` uses `daraPatchwork`, `daraDuo` and `oyoeBubu` directly.
- `FABRICS` holds the print swatches. `fab-patch.jpg` is also the print on the 3D fabric.
- `ATELIER_STILLS` (`public/img/atelier/stage-1…5.jpg`) are renders of the 3D scene, shown to visitors who prefer reduced motion or whose device can't run it. Replace them if the 3D scene changes.

## Deploying to Vercel

1. Push this repository to GitHub.
2. In Vercel, **Add New → Project**, import the repository. It's detected as Next.js; keep the default build settings.
3. Under **Environment Variables**, set `NEXT_PUBLIC_SITE_URL` to the final address (e.g. `https://agcouture.com`). It's used for the social-sharing preview links. Without it, the Vercel preview URL is used.
4. Deploy. Add the custom domain under **Settings → Domains**.

## How it's put together

```
app/                 layout, fonts, global styles, the page
components/hero/     campaign photography and 3D fabric renderer
components/intro/    legacy silk curtain (WebGL shader), logo reveal
components/atelier/  legacy 3D atelier scene and its static fallback
components/sections/ nav, colourways, manifesto, collections, shop, lookbook, join, footer
components/brand/    logo and brand tokens
lib/                 timeline, garment geometry, products, assets, contact, scroll helpers
```

- **Editorial hero.** Adjust the cuts, perspective macro approach, damped input response and arc-length-preserving cross-section in `lib/editorial-fabric.ts`. The cloth is a lightweight art-directed, physically inspired drape, not a full garment-physics simulation. The opening cloth uses a reconstructed patchwork repeat; the next two sweeps use actual Ember and Oyoe photograph crops with mirrored repeat wrapping (an inferred layout, not mill-supplied flat fabric scans). `scripts/print/rebuild-hero-print.py` rebuilds the Patchwork texture; `scripts/print/extract-campaign-textiles.py` extracts the other two; `scripts/render-hero-fabric.py` and `scripts/print/encode-fabric-posters.py` rebuild the three transparent fallback renders (Blender and Pillow required). The WebGL surface uses a perspective camera, scanned poplin normal/roughness maps, self-shadowing and subtle pointer/scroll inertia. It is loaded independently of the photographs and pauses offscreen. Non-WebGL devices use the corresponding textile render; reduced-motion visitors get instant manual photo selection. No generated models or live-action video are used.
- **Editorial collections.** `components/sections/Colourways.tsx` pairs four real garment photographs with their original print swatches. `Collections.tsx` presents the available collections in an asymmetric, responsive spread and passes the chosen collection to the shop filter. `Lookbook.tsx` uses the native dialog element for a full-screen, keyboard- and swipe-navigable gallery of original images. These sections no longer pin the page; the cinematic hero remains the primary animation. The previous moving marquee remains in code but is not mounted.
- **Local fonts.** The original Cormorant Garamond, Montserrat and Caveat are hosted locally as Latin variable WOFF2 fonts; their SIL OFL licenses are included in `app/font-assets/`.

### Legacy atelier (not mounted on the homepage)

- **One timeline.** Every moment in the atelier (unrolling, cutting, draping, sewing, the night turn, the pleated photo) is a range of scroll progress in `ATELIER_TIMELINE` in `lib/timeline.ts`. Adjust timing there.
- **Garment geometry** (`lib/garment-geometry.ts`) is pure functions with tests in `lib/garment-geometry.test.ts`.
- **Performance.** The 3D atelier isn't loaded until the visitor starts scrolling. Its code is fetched while the browser is idle, and its shaders are compiled before the first frame. It renders only while something is moving and pauses when off screen. The silk and the atelier never animate at the same time.
- **Fallbacks.** Visitors who ask for reduced motion, or whose browser has no hardware-accelerated WebGL, get the still version: a CSS silk gradient and a rendered still of each atelier stage. Nothing is hidden from them.

### The real-world pieces in the atelier

The studio is built from scans, so nothing in it is a toy:

- **Props** (`public/atelier/models/`): a photoscanned adjustable dress form on an oak base and steel pole, scanned tailor's shears (their own open/close animation is scrubbed in time with the cutting), and an antique treadle sewing machine whose needle bar, hand wheel and drive wheel move with every stitch. They come from Sketchfab; `MODEL_CREDITS` in `lib/assets.ts` lists the authors and licences, and the footer shows them as the CC BY licences require.
- **Room and materials** (`ATELIER_SCANS`): a Poly Haven studio HDRI, oak floor and table, and a scanned cotton poplin weave (all CC0). The Dara print is generated: `scripts/print/make-print.py` draws the patchwork and `scripts/print/waxify.py` adds the hand-cut wobble, wax crackle and uneven dye of a real wax print.
- **The dress is simulated cloth.** `scripts/bake-cloth.ts` runs the nine panels through a cloth solver (`lib/cloth-sim.ts`): they're carried from the table, draped on the form, pinned and sewn closed. The result is baked into `public/atelier/cloth.bin` (about 0.7 MB) and played back by scroll (`components/atelier/clothBake.ts`, `Garment.tsx`).
- **The body is the scan.** `lib/form-profile.json` is the scanned form's measured surface. The pattern (`lib/garment-geometry.ts`), the pins, the tape measure and the cloth collisions all follow it.

To change a model, edit `scripts/prepare-models.mjs` and rebuild:

```bash
SKETCHFAB_TOKEN=your-token node scripts/prepare-models.mjs
```

```bash
node --experimental-strip-types scripts/bake-cloth.ts
```

The first downloads, optimises (meshopt, WebP) and measures the models. The second re-bakes the cloth, which you need whenever the form, the pattern or the timeline's drape and sew ranges change. Then regenerate the stills in `public/img/atelier/`.

### Debugging the 3D scene

Add `?debug` to the URL to expose `window.__agc`. `__agc.lock(0.45)` freezes the atelier at that point of the story; `__agc.lock(null)` releases it.

Headless browsers without a GPU fall back to the still version. Add `?softgl` to force the 3D scene on a software renderer when taking automated screenshots (e.g. `/?debug&softgl`).
