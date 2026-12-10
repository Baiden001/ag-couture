"use client";

import { useMemo } from "react";
import { Color, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import { segment } from "@/lib/easing";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { kraftTexture } from "./textures";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const PAPER = new Color("#ffffff");
/** Near-black wine. Kept dark and desaturated so the spotlight never turns it pink. */
const NIGHT_FLOOR = new Color("#1c0408");

/** Kraft paper over the cutting table and studio floor, with a faint grid and paper noise. */
export const CuttingTable = () => {
  const material = useMemo(() => new MeshStandardMaterial({ map: kraftTexture(), roughness: 0.95 }), []);
  const floor = useBuilt(() => {
    const mesh = new Mesh(new PlaneGeometry(80, 80), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    return mesh;
  });

  useAtelierFrame((p) => {
    const night = segment(p, ...ATELIER_TIMELINE.night);
    material.color.copy(PAPER).lerp(NIGHT_FLOOR, night);
    material.envMapIntensity = 1 - night * 0.92;
    material.roughness = 0.95 - night * 0.25;
  });

  return <primitive object={floor} />;
};
