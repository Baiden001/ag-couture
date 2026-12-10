"use client";

import { useTexture } from "@react-three/drei";
import { useMemo } from "react";
import {
  BoxGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  NoColorSpace,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  type BufferGeometry,
  type Texture,
} from "three";
import { ATELIER_SCANS } from "@/lib/assets";
import { segment } from "@/lib/easing";
import { TABLE_TOP, TABLE_X, UNITS_PER_METRE, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const WHITE = new Color("#ffffff");
/** At night the room falls away: floor and table keep only the spotlight's pool. */
const NIGHT_TINT = new Color("#3a1d16");

const TOP_THICKNESS = 0.04 * UNITS_PER_METRE;
const LEG = 0.07 * UNITS_PER_METRE;
const OVERHANG = 0.5;

type ScanSet = { readonly color: string; readonly normal: string; readonly roughness: string };

const useScan = (scan: ScanSet): readonly [Texture, Texture, Texture] => {
  const { color, normal, roughness } = useTexture({ color: scan.color, normal: scan.normal, roughness: scan.roughness });
  return useMemo(() => {
    for (const texture of [color, normal, roughness]) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = 8;
      texture.colorSpace = texture === color ? SRGBColorSpace : NoColorSpace;
      texture.needsUpdate = true;
    }
    return [color, normal, roughness] as const;
  }, [color, normal, roughness]);
};

/** A box whose UVs are in world units divided by `tile`, so a wood scan keeps its real scale on every face. */
const worldBox = (width: number, height: number, depth: number, tile: number): BufferGeometry => {
  const geometry = new BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv");
  // BoxGeometry faces, in order: ±x (depth × height), ±y (width × depth), ±z (width × height).
  const faceSize: readonly (readonly [number, number])[] = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  for (let face = 0; face < 6; face++) {
    const [u, v] = faceSize[face] ?? [1, 1];
    for (let i = face * 4; i < face * 4 + 4; i++) uv.setXY(i, (uv.getX(i) * u) / tile, (uv.getY(i) * v) / tile);
  }
  return geometry;
};

const woodMaterial = ([color, normal, roughness]: readonly [Texture, Texture, Texture], clearcoat: number) =>
  new MeshPhysicalMaterial({
    map: color,
    normalMap: normal,
    normalScale: new Vector2(0.6, 0.6),
    roughnessMap: roughness,
    roughness: 1,
    clearcoat,
    clearcoatRoughness: 0.35,
  });

/**
 * The studio: an oak plank floor and a waist-high oak cutting table under the cloth. The dress form
 * stands on the floor beside the table, at the origin.
 */
export const CuttingTable = ({ layout }: { readonly layout: CuttingLayout }) => {
  const floorScan = useScan(ATELIER_SCANS.oakFloor);
  const tableScan = useScan(ATELIER_SCANS.oakTable);
  // Scans belong to drei's texture cache; a stable set keeps them out of disposal.
  const shared = useMemo(() => new Set<Texture>([...floorScan, ...tableScan]), [floorScan, tableScan]);

  const built = useBuilt(
    () => {
      const group = new Group();
      const floorMaterial = woodMaterial(floorScan, 0.25);
      const tableMaterial = woodMaterial(tableScan, 0.5);

      const floorTile = ATELIER_SCANS.oakFloor.size * UNITS_PER_METRE;
      const floorGeometry = new PlaneGeometry(90, 90);
      const floorUv = floorGeometry.getAttribute("uv");
      for (let i = 0; i < floorUv.count; i++) floorUv.setXY(i, (floorUv.getX(i) * 90) / floorTile, (floorUv.getY(i) * 90) / floorTile);
      const floor = new Mesh(floorGeometry, floorMaterial);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      group.add(floor);

      const tableTile = ATELIER_SCANS.oakTable.size * UNITS_PER_METRE;
      const width = layout.sheetWidth + OVERHANG * 2;
      const depth = layout.sheetDepth + OVERHANG * 2;
      const top = new Mesh(worldBox(width, TOP_THICKNESS, depth, tableTile), tableMaterial);
      top.position.set(TABLE_X, TABLE_TOP - TOP_THICKNESS / 2, 0);
      top.castShadow = top.receiveShadow = true;
      group.add(top);

      const legHeight = TABLE_TOP - TOP_THICKNESS;
      const inset = 0.35;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new Mesh(worldBox(LEG, legHeight, LEG, tableTile), tableMaterial);
          leg.position.set(TABLE_X + sx * (width / 2 - inset), legHeight / 2, sz * (depth / 2 - inset));
          leg.castShadow = leg.receiveShadow = true;
          group.add(leg);
        }
      }
      // Aprons under the top and low stretchers between the legs, as on a joiner's table.
      const apronHeight = 0.09 * UNITS_PER_METRE;
      const rails: readonly (readonly [number, number, number, number, number])[] = [
        [width - inset * 2, apronHeight, LEG * 0.6, 0, legHeight - apronHeight / 2],
        [LEG * 0.6, apronHeight, depth - inset * 2, 1, legHeight - apronHeight / 2],
        [LEG * 0.6, LEG * 0.8, depth - inset * 2, 1, 0.55],
      ];
      for (const [w, h, d, alongZ, y] of rails) {
        for (const side of [-1, 1]) {
          const rail = new Mesh(worldBox(w, h, d, tableTile), tableMaterial);
          rail.position.set(
            TABLE_X + (alongZ ? side * (width / 2 - inset) : 0),
            y,
            alongZ ? 0 : side * (depth / 2 - inset),
          );
          rail.castShadow = rail.receiveShadow = true;
          group.add(rail);
        }
      }
      return { group, floorMaterial, tableMaterial };
    },
    shared,
    [floorScan, tableScan, layout],
  );

  useAtelierFrame((p) => {
    const night = segment(p, ...ATELIER_TIMELINE.night);
    for (const material of [built.floorMaterial, built.tableMaterial]) {
      material.color.copy(WHITE).lerp(NIGHT_TINT, night);
      material.envMapIntensity = 1 - night * 0.9;
    }
  });

  return <primitive object={built.group} />;
};
