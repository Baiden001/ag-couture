"use client";

import { useEffect } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Line,
  LineDashedMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
  type Material,
} from "three";
import { easeInOutCubic, segment } from "@/lib/easing";
import { panelOutline, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { pieceHeight } from "./Garment";
import { caveatFamily, labelTexture } from "./textures";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

/** Gold and red glass-head pins, placed as fractions of each pattern's size. */
const PATTERN_PINS: readonly (readonly [number, number, number])[] = [
  [-0.18, 0.25, 0xc9a24a],
  [0.2, -0.3, 0x9b2a2e],
];

type Tissue = {
  readonly group: Group;
  readonly fadeMaterials: readonly { material: Material; base: number }[];
  readonly label: { material: MeshBasicMaterial; text: string } | null;
};

const buildTissue = (layout: CuttingLayout, index: number): Tissue => {
  const panel = layout.panels[index]!;
  const { shape, bounds, definition } = panel;
  const group = new Group();
  group.position.set(panel.x, pieceHeight(index) + 0.012, panel.z);
  group.rotation.x = -Math.PI / 2;

  const paperMaterial = new MeshStandardMaterial({
    color: 0xf6efe0,
    roughness: 1,
    transparent: true,
    opacity: 0.9,
    side: DoubleSide,
    depthWrite: false,
  });
  const paperGeometry = new BufferGeometry();
  paperGeometry.setAttribute("position", new BufferAttribute(shape.flat.slice(), 3));
  paperGeometry.setIndex(shape.index);
  paperGeometry.computeVertexNormals();
  const paper = new Mesh(paperGeometry, paperMaterial);
  paper.receiveShadow = true;
  group.add(paper);

  const outlineMaterial = new LineDashedMaterial({ color: 0x6e5a40, dashSize: 0.06, gapSize: 0.035, transparent: true });
  const outline = new Line(
    new BufferGeometry().setFromPoints(panelOutline(shape).map((v) => new Vector3(v.x, v.y, 0.005))),
    outlineMaterial,
  );
  outline.computeLineDistances();
  group.add(outline);

  const fadeMaterials: { material: Material; base: number }[] = [
    { material: paperMaterial, base: 0.9 },
    { material: outlineMaterial, base: 1 },
  ];
  let label: Tissue["label"] = null;

  if (definition.label) {
    const labelMaterial = new MeshBasicMaterial({
      map: labelTexture(definition.label, caveatFamily()),
      transparent: true,
      depthWrite: false,
    });
    const labelMesh = new Mesh(new PlaneGeometry(1.2, 0.3), labelMaterial);
    labelMesh.position.set(bounds.cx, bounds.cy, 0.01);
    if (bounds.height > bounds.width * 1.4) labelMesh.rotation.z = Math.PI / 2;
    group.add(labelMesh);
    fadeMaterials.push({ material: labelMaterial, base: 1 });
    label = { material: labelMaterial, text: definition.label };

    PATTERN_PINS.forEach(([ox, oy, color]) => {
      const material = new MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.3, transparent: true });
      const pin = new Mesh(new SphereGeometry(0.045, 14, 10), material);
      pin.position.set(bounds.cx + ox * bounds.width, bounds.cy + oy * bounds.height, 0.05);
      pin.castShadow = true;
      group.add(pin);
      fadeMaterials.push({ material, base: 1 });
    });
  }
  group.visible = false;
  return { group, fadeMaterials, label };
};

/**
 * Stage 2: cream tissue patterns drop onto the cloth, each with a dashed
 * outline, a handwritten label and pins; they lift away once cut.
 */
export const PatternPieces = ({ layout }: { readonly layout: CuttingLayout }) => {
  const built = useBuilt(
    () => {
      const group = new Group();
      const tissues = layout.panels.map((_, i) => buildTissue(layout, i));
      tissues.forEach((tissue) => group.add(tissue.group));
      return { group, tissues };
    },
    undefined,
    [layout],
  );

  // Redraw the labels once Caveat has loaded, so they never show a fallback font.
  useEffect(() => {
    const family = caveatFamily();
    let cancelled = false;
    document.fonts
      .load(`600 70px ${family}`)
      .then(() => {
        if (cancelled) return;
        built.tissues.forEach(({ label }) => {
          if (!label) return;
          label.material.map?.dispose();
          label.material.map = labelTexture(label.text, family);
          label.material.needsUpdate = true;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [built]);

  useAtelierFrame((p) => {
    built.tissues.forEach(({ group, fadeMaterials }, i) => {
      const drop = easeInOutCubic(segment(p, ...staggerRange(ATELIER_TIMELINE.patternDrop, i)));
      const lift = segment(p, ...staggerRange(ATELIER_TIMELINE.tissueLift, i));
      const presence = drop * (1 - lift);
      group.visible = presence > 0.01;
      if (!group.visible) return;
      group.position.y = pieceHeight(i) + 0.012 + (1 - drop) * 1.1 + lift * 0.7;
      fadeMaterials.forEach(({ material, base }) => {
        material.opacity = base * presence;
      });
    });
  });

  return <primitive object={built.group} />;
};
