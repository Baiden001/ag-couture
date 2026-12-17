"use client";

import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import { Color, MeshPhysicalMaterial, NoColorSpace, RepeatWrapping, SRGBColorSpace, Vector2, type Texture } from "three";
import { ATELIER_SCANS } from "@/lib/assets";
import { PRINT_TILE, UNITS_PER_METRE } from "@/lib/garment-geometry";

export type FabricMaps = {
  /** The printed cloth, tiled in world units (see PRINT_TILE). */
  readonly print: Texture;
  /** Photoscanned cotton poplin weave (normal + roughness), repeating at its real size. */
  readonly weave: Texture;
  readonly weaveRoughness: Texture;
  /** Shared textures that individual components must not dispose. */
  readonly shared: ReadonlySet<Texture>;
};

/** Print UVs count print tiles; this many weave tiles fit in one print tile. */
const WEAVE_PER_PRINT = 1 / PRINT_TILE / (ATELIER_SCANS.poplin.size * UNITS_PER_METRE);

const tile = (texture: Texture, repeat: number, colour: boolean): void => {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  texture.repeat.set(repeat, repeat);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
};

/** Loads the print and the scanned weave once; drei's cache owns and disposes them. */
export const useFabricMaps = (): FabricMaps => {
  const { print, weave, weaveRoughness } = useTexture({
    print: ATELIER_SCANS.print.src,
    weave: ATELIER_SCANS.poplin.normal,
    weaveRoughness: ATELIER_SCANS.poplin.roughness,
  });
  return useMemo(() => {
    tile(print, 1, true);
    tile(weave, WEAVE_PER_PRINT, false);
    tile(weaveRoughness, WEAVE_PER_PRINT, false);
    return { print, weave, weaveRoughness, shared: new Set<Texture>([print, weave, weaveRoughness]) };
  }, [print, weave, weaveRoughness]);
};

/**
 * Printed cotton: a matte, slightly fuzzy cloth. Roughness comes from the scan, and the warm sheen
 * lobe gives the soft rim light real cotton has at grazing angles.
 */
export const createCottonMaterial = (maps: FabricMaps, options: { map?: Texture } = {}): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({
    map: options.map ?? maps.print,
    normalMap: maps.weave,
    normalScale: new Vector2(0.48, 0.48),
    roughnessMap: maps.weaveRoughness,
    roughness: 1,
    sheen: 0.22,
    sheenRoughness: 0.78,
    sheenColor: new Color("#b3a99b"),
    specularIntensity: 0.27,
    envMapIntensity: 0.68,
  });
