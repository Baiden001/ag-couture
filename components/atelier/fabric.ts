"use client";

import { useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { Color, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace, Vector2, type Texture } from "three";
import { FABRICS } from "@/lib/assets";
import { weaveNormalMap } from "./textures";

export type FabricMaps = {
  /** The printed cloth, tiled in world units (see PRINT_TILE). */
  readonly print: Texture;
  /** Woven cotton normal map. */
  readonly weave: Texture;
  /** Shared textures that individual components must not dispose. */
  readonly shared: ReadonlySet<Texture>;
};

/** Loads the patchwork print once and builds the weave normal map; disposed with the canvas. */
export const useFabricMaps = (): FabricMaps => {
  const print = useTexture(FABRICS.patch);
  const maps = useMemo(() => {
    print.wrapS = print.wrapT = RepeatWrapping;
    print.colorSpace = SRGBColorSpace;
    print.anisotropy = 8;
    print.needsUpdate = true;
    const weave = weaveNormalMap(256, 40, 2.2);
    return { print, weave, shared: new Set<Texture>([print, weave]) };
  }, [print]);
  useEffect(() => () => maps.weave.dispose(), [maps]);
  return maps;
};

/** Cotton print: physical material with sheen, weave normals, roughness ≈ 0.8. */
export const createCottonMaterial = (maps: FabricMaps, options: { map?: Texture } = {}): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({
    map: options.map ?? maps.print,
    normalMap: maps.weave,
    normalScale: new Vector2(0.45, 0.45),
    roughness: 0.8,
    sheen: 0.6,
    sheenRoughness: 0.7,
    sheenColor: new Color("#f3dcc0"),
    envMapIntensity: 0.6,
  });
