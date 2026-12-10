import type { PhotoKey } from "./assets";

export const COLLECTIONS = ["Dara", "Oyoe", "Tando"] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type ShopFilter = "All" | Collection;
export const SHOP_FILTERS: readonly ShopFilter[] = ["All", ...COLLECTIONS];

export type Product = {
  readonly id: string;
  readonly name: string;
  readonly colourway: string;
  readonly collection: Collection;
  readonly photo: PhotoKey;
  /** TODO(client): fill in prices in Ghana cedis. `null` renders as "GH₵ —". */
  readonly priceGhs: number | null;
};

const product = (
  id: string,
  name: string,
  colourway: string,
  collection: Collection,
  photo: PhotoKey,
): Product => ({ id, name, colourway, collection, photo, priceGhs: null });

export const PRODUCTS: readonly Product[] = [
  product("dara-patchwork", "Dara Girlie Dress", "Patchwork", "Dara", "daraPatchwork"),
  product("dara-sunflower", "Dara Girlie Dress", "Sunflower", "Dara", "daraBlue"),
  product("dara-ember", "Dara Girlie Dress", "Ember", "Dara", "daraMono"),
  product("dara-garden", "Dara Girlie Dress", "Garden", "Dara", "daraGreen"),
  product("dara-shirtdress-gold", "Dara Shirt-dress", "Gold", "Dara", "shirtdressGold"),
  product("oyoe-bubu-noir", "Oyoe Bubu", "Noir", "Oyoe", "oyoeBubu"),
  product("oyoe-bubu-violet", "Oyoe Bubu", "Violet", "Oyoe", "bubuPurple"),
  product("oyoe-two-piece-patchwork", "Oyoe Two-Piece", "Patchwork", "Oyoe", "setPatch"),
  product("tando-trousers-gold-key", "Wide-leg Trousers", "Gold Key", "Tando", "pantsGold"),
  product("tando-trousers-azure", "Wide-leg Trousers", "Azure", "Tando", "pantsBlue"),
  product("tando-wrap-skirt-azure", "Wrap Maxi Skirt", "Azure", "Tando", "skirtBlue"),
  product("tando-tiered-skirt-palm", "Tiered Skirt", "Palm", "Tando", "tieredSkirt"),
];

export const formatPrice = (priceGhs: number | null): string =>
  priceGhs === null ? "GH₵ —" : `GH₵ ${priceGhs.toLocaleString("en-GH")}`;

export const productTitle = (p: Product): string => `${p.name} — ${p.colourway}`;
