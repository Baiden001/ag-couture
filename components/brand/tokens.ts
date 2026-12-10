export const BRAND = {
  wine: "#7B1424",
  deep: "#4A0B15",
  night: "#2A0A10",
  paper: "#F6EFE4",
  sand: "#EFE4D4",
  kraft: "#D2BB94",
  gold: "#C9A24A",
  goldLight: "#E8C98A",
  ink: "#21151A",
  cream: "#F6E6CF",
} as const;

export type BrandColor = keyof typeof BRAND;
