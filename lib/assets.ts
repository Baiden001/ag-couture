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
  oyoeBubu: photo("oyoe-bubu", 1170, 1200, "Oyoe bubu in black and gold print"),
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

/**
 * Materials for the 3D atelier: photoscans from Poly Haven (CC0) and the Dara print. `size` is the
 * real-world width of one tile in metres, so each texture repeats at its true scale.
 */
export const ATELIER_SCANS = {
  studio: "/atelier/studio.hdr",
  /** Seamless recreation of the Dara patchwork wax print (60 cm repeat) for the 3D cloth. */
  print: { src: "/atelier/dara-print.jpg", size: 0.6 },
  poplin: { normal: "/atelier/poplin-normal.jpg", roughness: "/atelier/poplin-rough.jpg", size: 0.29 },
  oakFloor: {
    color: "/atelier/oak-floor-color.jpg",
    normal: "/atelier/oak-floor-normal.jpg",
    roughness: "/atelier/oak-floor-rough.jpg",
    size: 1.2,
  },
  oakTable: {
    color: "/atelier/oak-table-color.jpg",
    normal: "/atelier/oak-table-normal.jpg",
    roughness: "/atelier/oak-table-rough.jpg",
    size: 1,
  },
  /** Photoscanned and modelled props from Sketchfab, optimised by scripts/prepare-models.mjs. */
  models: {
    dressForm: "/atelier/models/dress-form.glb",
    formStand: "/atelier/models/form-stand.glb",
    shears: "/atelier/models/shears.glb",
    sewingMachine: "/atelier/models/sewing-machine.glb",
  },
} as const;

/** Credits for the 3D models above, shown in the footer as their licences require. */
export const MODEL_CREDITS = [
  { work: "Sewing mannequin (photoscan)", author: "Steren", licence: "CC BY 4.0", url: "https://sketchfab.com/3d-models/sewing-mannequin-207e304288ea459c8dace6870928a1ea" },
  { work: "Sewing mannequin (stand base)", author: "SlagPerch 3D", licence: "CC BY 4.0", url: "https://sketchfab.com/3d-models/sewing-mannequin-8093eb3b15dd4d7b917823017825c56d" },
  { work: "Tailor's Scissors", author: "shuvalov.di", licence: "Sketchfab Free Standard", url: "https://sketchfab.com/3d-models/tailors-scissors-2318ed5e22a2420a9ddaa914333f8fbf" },
  { work: "Old Sewing Machine", author: "CharlesNG", licence: "Sketchfab Free Standard", url: "https://sketchfab.com/3d-models/old-sewing-machine-b4cc8c9b0e07495bb710c842b35ec600" },
] as const;
