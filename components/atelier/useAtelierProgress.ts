"use client";

import { useFrame } from "@react-three/fiber";
import { createContext, useContext, useEffect, useMemo, type RefObject } from "react";
import type { Group, Material, Mesh, Object3D, Texture } from "three";

import { atelierState } from "./atelierStore";

export { atelierState };

/** Frame priorities: negative ones run before default (0) callbacks and never take over rendering. */
export const FRAME_PRIORITY = { progress: -3, form: -2 } as const;

type AtelierFrame = (progress: number, time: number, delta: number) => void;

/** useFrame that hands you the damped atelier progress. */
export const useAtelierFrame = (callback: AtelierFrame, priority = 0): void => {
  useFrame((_, delta) => callback(atelierState.progress, atelierState.time, delta), priority);
};

export const FormContext = createContext<RefObject<Group | null> | null>(null);

export const useFormRef = (): RefObject<Group | null> => {
  const ref = useContext(FormContext);
  if (!ref) throw new Error("useFormRef must be used inside <DressForm>");
  return ref;
};

const disposeTextures = (material: Material, keep: ReadonlySet<Texture>): void => {
  Object.values(material).forEach((value: unknown) => {
    if (value && typeof value === "object" && "isTexture" in value && !keep.has(value as Texture)) {
      (value as Texture).dispose();
    }
  });
};

/** Disposes every geometry, material and texture under `root` (meshes and lines). Textures in `keep` survive. */
export const disposeTree = (root: Object3D, keep: ReadonlySet<Texture>): void => {
  root.traverse((node) => {
    const drawable = node as Partial<Mesh>;
    if (!drawable.geometry) return;
    drawable.geometry.dispose();
    const materials = Array.isArray(drawable.material) ? drawable.material : drawable.material ? [drawable.material] : [];
    materials.forEach((material) => {
      disposeTextures(material, keep);
      material.dispose();
    });
    if (drawable.customDepthMaterial) drawable.customDepthMaterial.dispose();
  });
};

const KEEP_NOTHING: ReadonlySet<Texture> = new Set();

type Built = Object3D | { readonly group: Object3D };

const rootOf = (built: Built): Object3D => ("isObject3D" in built ? built : built.group);

/** Builds imperative three.js objects once (per `deps`) and disposes them on unmount. */
export const useBuilt = <T extends Built>(
  build: () => T,
  keep: ReadonlySet<Texture> = KEEP_NOTHING,
  deps: readonly unknown[] = [],
): T => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(build, deps);
  useEffect(() => () => disposeTree(rootOf(built), keep), [built, keep]);
  return built;
};
