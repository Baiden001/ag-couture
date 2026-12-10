"use client";

import { DoubleSide, Float32BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { easeInOutCubic, segment } from "@/lib/easing";
import { BUST_Y, WAIST_Y, torsoPoint } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { tapeTexture } from "./textures";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const SEGMENTS = 160;
const TAPE_HALF_WIDTH = 0.03;

/** A ribbon that wraps once around the torso at height `y`, starting at centre front. */
const buildRibbon = (y: number, material: MeshStandardMaterial): { mesh: Mesh; indexCount: number } => {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let length = 0;
  let previous = torsoPoint(Math.PI / 2, y, 0.012);
  for (let k = 0; k <= SEGMENTS; k++) {
    const point = torsoPoint(Math.PI / 2 + (k / SEGMENTS) * Math.PI * 2, y, 0.012);
    length += point.distanceTo(previous);
    previous = point;
    positions.push(point.x, y - TAPE_HALF_WIDTH, point.z, point.x, y + TAPE_HALF_WIDTH, point.z);
    uvs.push(length / 1.5, 0, length / 1.5, 1);
  }
  for (let k = 0; k < SEGMENTS; k++) {
    const a = k * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.setDrawRange(0, 0);
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = true;
  return { mesh, indexCount: index.length };
};

/** Stage 3: a yellow tape measure wraps the waist, then the bust. */
export const TapeMeasure = () => {
  const built = useBuilt(() => {
    const group = new Group();
    const material = new MeshStandardMaterial({ map: tapeTexture(), roughness: 0.55, side: DoubleSide, transparent: true });
    const ribbons = [buildRibbon(WAIST_Y, material), buildRibbon(BUST_Y, material)];
    ribbons.forEach((ribbon) => group.add(ribbon.mesh));
    return { group, ribbons, material };
  });

  useAtelierFrame((p) => {
    const fade = segment(p, ...ATELIER_TIMELINE.tapeOut);
    built.material.opacity = 1 - fade;
    built.ribbons.forEach(({ mesh, indexCount }, k) => {
      const wrap = easeInOutCubic(segment(p, ...staggerRange(ATELIER_TIMELINE.tape, k)));
      mesh.geometry.setDrawRange(0, Math.floor((indexCount * wrap) / 6) * 6);
      mesh.visible = wrap > 0 && fade < 1;
    });
  });

  return <primitive object={built.group} />;
};
