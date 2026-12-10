/**
 * Every photo the site uses. To swap in the client's originals, drop the new
 * file into /public/img and change the path (and size) here — nothing else.
 */
export type Photo = {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
};

const photo = (name: string, width: number, height: number, alt: string): Photo => ({
  src: `/img/${name}.jpg`,
  width,
  height,
  alt,
});

export const PHOTOS = {
  daraPatchwork: photo("dara-patchwork", 1170, 1200, "Model in the Dara dress in patchwork print, holding a fan"),
  daraBlue: photo("dara-blue", 1170, 1200, "Dara dress in blue and gold sunflower print"),
  daraMono: photo("dara-mono", 920, 1200, "Dara dress in rust and black ember print"),
  daraGreen: photo("dara-green", 1170, 1200, "Dara dress in green garden print"),
  daraDuo: photo("dara-duo", 1170, 1200, "Two models in Dara dresses"),
  oyoeBubu: photo("oyoe-bubu", 382, 415, "Oyoe bubu in black and gold print"),
  bubuPurple: photo("bubu-purple", 382, 415, "Oyoe bubu in violet print"),
  setPatch: photo("set-patch", 382, 415, "Patchwork two-piece set"),
  shirtdressGold: photo("shirtdress-gold", 382, 415, "Gold print shirt-dress"),
  pantsGold: photo("pants-gold", 382, 415, "Wide-leg trousers in gold key print"),
  pantsBlue: photo("pants-blue", 382, 415, "Wide-leg trousers in azure print"),
  skirtBlue: photo("skirt-blue", 382, 415, "Azure wrap maxi skirt"),
  tieredSkirt: photo("tiered-skirt", 382, 415, "Tiered skirt in green palm print"),
  slitSkirt: photo("slit-skirt", 382, 415, "Side-slit print skirt"),
  outdoorMaxi: photo("outdoor-maxi", 382, 415, "Halter maxi dress in coral leaf print, outdoors"),
  kimono: photo("kimono", 382, 415, "Long kimono-style dress"),
  twopieceSets: photo("twopiece-sets", 382, 415, "Matching shirt and shorts sets"),
  heroPortrait: photo("hero-portrait", 382, 415, "Portrait in an AG Couture top"),
} as const;

export type PhotoKey = keyof typeof PHOTOS;

/** Fabric swatches: used as 3D textures and as colourway chips. */
export const FABRICS = {
  patch: "/img/fab-patch.jpg",
  sun: "/img/fab-sun.jpg",
  ember: "/img/fab-ember.jpg",
  garden: "/img/fab-garden.jpg",
  oyoe: "/img/fab-oyoe.jpg",
} as const;

export type FabricKey = keyof typeof FABRICS;

/** Rendered stills of each atelier stage, used when WebGL is unavailable or motion is reduced. */
export const ATELIER_STILLS = [
  "/img/atelier/stage-1.jpg",
  "/img/atelier/stage-2.jpg",
  "/img/atelier/stage-3.jpg",
  "/img/atelier/stage-4.jpg",
  "/img/atelier/stage-5.jpg",
] as const;
