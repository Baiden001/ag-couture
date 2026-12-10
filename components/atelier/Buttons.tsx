"use client";

import { CircleGeometry, CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { segment } from "@/lib/easing";
import { BUTTON_HEIGHTS, garmentPoint } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const HOLE_OFFSETS: readonly (readonly [number, number])[] = [
  [-0.015, -0.015],
  [0.015, -0.015],
  [-0.015, 0.015],
  [0.015, 0.015],
];

/** Stage 4: pearl buttons with four holes press on down the placket, one by one. */
export const Buttons = () => {
  const built = useBuilt(() => {
    const group = new Group();
    const pearl = new MeshPhysicalMaterial({
      color: 0xf3eee4,
      roughness: 0.18,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      iridescence: 0.6,
      iridescenceIOR: 1.6,
    });
    const holeMaterial = new MeshStandardMaterial({ color: 0x8d8476 });
    const body = new CylinderGeometry(0.055, 0.055, 0.026, 28);
    const hole = new CircleGeometry(0.008, 10);
    const buttons = BUTTON_HEIGHTS.map((y) => {
      const button = new Group();
      button.position.copy(garmentPoint(Math.PI / 2, y, 0.055));
      const disc = new Mesh(body, pearl);
      disc.rotation.x = Math.PI / 2;
      disc.castShadow = true;
      button.add(disc);
      HOLE_OFFSETS.forEach(([x, z]) => {
        const h = new Mesh(hole, holeMaterial);
        h.position.set(x, z, 0.0135);
        button.add(h);
      });
      button.scale.setScalar(0);
      group.add(button);
      return button;
    });
    return { group, buttons };
  });

  useAtelierFrame((p) => {
    built.buttons.forEach((button, k) => {
      const t = segment(p, ...staggerRange(ATELIER_TIMELINE.buttons, k));
      // Overshoot slightly, as if pressed on with a thumb.
      button.scale.setScalar(t < 1 ? t * (1 + 0.4 * Math.sin(t * Math.PI)) : 1);
      button.visible = t > 0;
    });
  });

  return <primitive object={built.group} />;
};
