"use client";

import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import { segment, smoothstep } from "@/lib/easing";
import { pinPlacements } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

type Pin = { readonly group: Group; readonly head: Mesh; readonly shaft: Mesh; readonly normal: Vector3 };

const HEAD_COLOURS = [0xc9a24a, 0x9b2a2e, 0xe8e2d6] as const;

/** Stages 3–4: pins slide in along both side seams, then back out once sewn. */
export const Pins = () => {
  const built = useBuilt(() => {
    const group = new Group();
    const heads = HEAD_COLOURS.map((color) => new MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.3 }));
    const steel = new MeshStandardMaterial({ color: 0xcfd3d8, metalness: 1, roughness: 0.25 });
    const headGeometry = new SphereGeometry(0.032, 12, 10);
    const shaftGeometry = new CylinderGeometry(0.005, 0.005, 0.16, 6);
    shaftGeometry.rotateZ(Math.PI / 2);
    const pins: Pin[] = pinPlacements().map(({ position, theta, side }, k) => {
      const normal = new Vector3(Math.cos(theta), 0, 0).normalize();
      const pin = new Group();
      pin.position.copy(position);
      pin.rotation.z = (side ? -1 : 1) * 0.25;
      const head = new Mesh(headGeometry, heads[k % heads.length]);
      head.castShadow = true;
      const shaft = new Mesh(shaftGeometry, steel);
      pin.add(head, shaft);
      pin.visible = false;
      group.add(pin);
      return { group: pin, head, shaft, normal };
    });
    return { group, pins };
  });

  useAtelierFrame((p) => {
    built.pins.forEach(({ group, head, shaft, normal }, k) => {
      const pushIn = smoothstep(segment(p, ...staggerRange(ATELIER_TIMELINE.pinsIn, k)));
      const pullOut = smoothstep(segment(p, ...staggerRange(ATELIER_TIMELINE.pinsOut, k)));
      group.visible = pushIn > 0 && pullOut < 1;
      if (!group.visible) return;
      // 0 = fully in (head resting on the cloth); larger = further out along the normal.
      const out = (1 - pushIn) * 0.25 + pullOut * 0.25;
      head.position.copy(normal).multiplyScalar(0.075 + out);
      shaft.position.copy(normal).multiplyScalar(0.005 + out);
    });
  });

  return <primitive object={built.group} />;
};
