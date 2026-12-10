"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Plane,
  PlaneGeometry,
  Vector3,
} from "three";
import { easeInOutCubic, lerp, segment } from "@/lib/easing";
import { PRINT_TILE, TABLE_X, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { createCottonMaterial, type FabricMaps } from "./fabric";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const ROLL_RADIUS = 0.36;
const ROLL_END_RADIUS = 0.15;

/** Gentle ripples, with edges that curl up slightly, like cloth smoothed by hand. */
const buildSheetGeometry = (width: number, depth: number): PlaneGeometry => {
  const geometry = new PlaneGeometry(width, depth, 70, 90);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    uv.setXY(i, (x + TABLE_X) * PRINT_TILE, y * PRINT_TILE);
    const edgeX = Math.max(0, Math.abs(x) - width / 2 + 0.35) / 0.35;
    const edgeY = Math.max(0, Math.abs(y) - depth / 2 + 0.3) / 0.3;
    const ripple = 0.011 * Math.sin(x * 2.3 + y * 0.9) + 0.007 * Math.sin(y * 4.1 - x * 1.7);
    position.setZ(i, 0.022 + ripple + 0.03 * edgeX * edgeX + 0.02 * edgeY * edgeY);
  }
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Stage 1: the roll travels across the table and thins as it goes; the cloth
 * appears behind it, revealed by a clipping plane that follows the roll.
 */
export const FabricRoll = ({ layout, maps }: { readonly layout: CuttingLayout; readonly maps: FabricMaps }) => {
  const gl = useThree((state) => state.gl);
  const { sheetWidth, sheetDepth } = layout;
  const clipPlane = useMemo(() => new Plane(new Vector3(0, 0, -1), 0), []);

  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  const built = useBuilt(
    () => {
      const group = new Group();

      const sheetMaterial = createCottonMaterial(maps);
      sheetMaterial.side = DoubleSide;
      sheetMaterial.transparent = true;
      sheetMaterial.clippingPlanes = [clipPlane];
      const sheet = new Mesh(buildSheetGeometry(sheetWidth, sheetDepth), sheetMaterial);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(TABLE_X, 0.004, 0);
      sheet.receiveShadow = true;
      group.add(sheet);

      const rollPrint = maps.print.clone();
      rollPrint.repeat.set(2.3, sheetWidth * PRINT_TILE);
      rollPrint.needsUpdate = true;
      const endMaterial = new MeshStandardMaterial({ color: 0x3b1b12, roughness: 0.9 });
      const roll = new Mesh(new CylinderGeometry(ROLL_RADIUS, ROLL_RADIUS, sheetWidth + 0.1, 48), [
        createCottonMaterial(maps, { map: rollPrint }),
        endMaterial,
        endMaterial,
      ]);
      roll.rotation.z = Math.PI / 2;
      roll.castShadow = true;
      group.add(roll);

      const core = new Mesh(
        new CylinderGeometry(0.08, 0.08, sheetWidth + 0.4, 16),
        new MeshStandardMaterial({ color: 0xc8a46a, roughness: 0.6 }),
      );
      core.rotation.z = Math.PI / 2;
      group.add(core);

      return { group, sheet, sheetMaterial, roll, core };
    },
    maps.shared,
    [maps, sheetWidth, sheetDepth, clipPlane],
  );

  useAtelierFrame((p) => {
    const { sheet, sheetMaterial, roll, core } = built;
    const unrolled = easeInOutCubic(segment(p, ...ATELIER_TIMELINE.unroll));
    const z0 = -sheetDepth / 2 - 0.2;
    const z1 = sheetDepth / 2 + 0.2;
    const rz = lerp(z0, z1, unrolled);
    const radius = lerp(ROLL_RADIUS, ROLL_END_RADIUS, unrolled);
    roll.scale.set(radius / ROLL_RADIUS, 1, radius / ROLL_RADIUS);
    roll.position.set(TABLE_X, radius, rz);
    // Roll without slipping: angle = distance / radius, using the mean radius so far.
    roll.rotation.x = (rz - z0) / ((ROLL_RADIUS + radius) / 2);
    core.position.copy(roll.position);
    core.rotation.x = roll.rotation.x;
    roll.visible = core.visible = unrolled < 0.995;
    clipPlane.constant = rz;

    const gone = easeInOutCubic(segment(p, ...ATELIER_TIMELINE.sheetFade));
    sheetMaterial.opacity = 1 - gone;
    sheet.visible = gone < 1 && p < 0.5;
  });

  return <primitive object={built.group} />;
};
