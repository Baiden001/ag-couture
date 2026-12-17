"use client";

import { use, useMemo } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh } from "three";
import { segment } from "@/lib/easing";
import { tableUvs, type CutPath, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { loadClothBake, sampleCloth, type ClothBake } from "./clothBake";
import { createCottonMaterial, type FabricMaps } from "./fabric";
import { useAtelierFrame, useBuilt, useFormRef } from "./useAtelierProgress";

/** Height of each piece above the table; staggered so overlapping pieces never z-fight. */
export const pieceHeight = (index: number): number => 0.066 + index * 0.003;

/** The bake lifts every piece by this much when the pieces are separated after cutting. */
const SEPARATION_LIFT = 0.03;

type Piece = {
  readonly mesh: Mesh;
  readonly positions: Float32Array;
  /** Last sampled progress, so normals are only rebuilt when the cloth actually moves. */
  last: number;
};

const buildPiece = (layout: CuttingLayout, maps: FabricMaps, bake: ClothBake, index: number): Piece => {
  const panel = layout.panels[index]!;
  const frames = bake.panels[index];
  if (!frames || frames.vertexCount * 3 !== panel.shape.flat.length) throw new Error(`Cloth bake does not match panel ${index}`);
  const positions = frames.frames[0]!.slice();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new BufferAttribute(tableUvs(panel), 2));
  geometry.setIndex(panel.shape.index);
  geometry.computeVertexNormals();

  const material = createCottonMaterial(maps);
  material.side = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  // Positions are baked in the form's space; the form's turntable transform is applied on top.
  mesh.matrixAutoUpdate = false;
  return { mesh, positions, last: Number.NaN };
};

/** How far the shears have cut, as a distance along the cut path. */
export const cutDistance = (p: number, path: CutPath): number => segment(p, ...ATELIER_TIMELINE.cut) * path.total;

/**
 * The nine panels: revealed as the shears cut them out, then picked up, carried to
 * the form, pinned and sewn, played back from a cloth simulation baked offline.
 */
export const Garment = ({
  layout,
  maps,
  cutPath,
}: {
  readonly layout: CuttingLayout;
  readonly maps: FabricMaps;
  readonly cutPath: CutPath;
}) => {
  const bake = use(useMemo(loadClothBake, []));
  const formRef = useFormRef();
  const built = useBuilt(
    () => {
      const group = new Group();
      const pieces = layout.panels.map((_, i) => buildPiece(layout, maps, bake, i));
      pieces.forEach((piece) => group.add(piece.mesh));
      return { group, pieces };
    },
    maps.shared,
    [layout, maps, bake],
  );

  useAtelierFrame((p) => {
    const form = formRef.current;
    if (!form) return;
    const cut = cutDistance(p, cutPath);
    const lift = segment(p, ...ATELIER_TIMELINE.separate);

    built.pieces.forEach((piece, i) => {
      const { mesh, positions } = piece;
      const isCut = cut >= cutPath.lengths[cutPath.panelEnds[i]!]!;
      mesh.visible = isCut && p > ATELIER_TIMELINE.cut[0];
      if (!mesh.visible) return;
      mesh.matrix.copy(form.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;

      // After the last stored frame the cloth is settled. Keep the sample
      // fixed during the turntable instead of rebuilding its denser normals
      // on every scroll/ambient frame.
      const frames = bake.panels[i]!;
      const end = bake.p0 + (frames.firstFrame + frames.frames.length - 1) * bake.frameP;
      const sampleAt = Math.min(Math.max(p, bake.p0), end);
      const settled = lift >= 1 ? sampleAt : p;
      if (settled === piece.last) return;
      piece.last = settled;
      sampleCloth(bake, bake.panels[i]!, sampleAt, positions);
      if (lift < 1) {
        // Before the pieces are separated they lie flat, a little lower than in the bake.
        for (let v = 1; v < positions.length; v += 3) positions[v] = positions[v]! - SEPARATION_LIFT * (1 - lift);
      }
      const geometry = mesh.geometry;
      geometry.getAttribute("position").needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
    });
  });

  return <primitive object={built.group} />;
};
