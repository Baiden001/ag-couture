import { useSyncExternalStore } from "react";
import type { ShopFilter } from "./products";

let filter: ShopFilter = "All";
const listeners = new Set<() => void>();

export const setShopFilter = (next: ShopFilter): void => {
  if (next === filter) return;
  filter = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getFilter = () => filter;
const getServerFilter = (): ShopFilter => "All";

export const useShopFilter = (): ShopFilter => useSyncExternalStore(subscribe, getFilter, getServerFilter);
