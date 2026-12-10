"use client";

import { useMemo } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { segment } from "@/lib/easing";
import { sampleCutPath, type CutPath } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { cutDistance } from "./Garment";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const LOOK_AHEAD = 0.22;
/** Blade strokes per world unit travelled. */
const STROKES_PER_UNIT = 6.5;

const bladeShape = (): Shape => {
  const shape = new Shape();
  shape.moveTo(-0.06, -0.03);
  shape.quadraticCurveTo(0.4, -0.05, 1.12, -0.006);
  shape.lineTo(1.14, 0);
  shape.quadraticCurveTo(0.45, 0.022, -0.06, 0.038);
  shape.lineTo(-0.09, 0);
  shape.closePath();
  return shape;
};

/**
 * One half of the shears: a bevelled steel blade, and a black handle bent up
 * and back (so the blades can lie flat on the table) ending in a ring. The
 * lower ring is bigger, for the fingers.
 */
const buildHalf = (side: 1 | -1, steel: MeshPhysicalMaterial, handle: MeshStandardMaterial): Group => {
  const half = new Group();
  const lift = side > 0 ? 0.02 : 0;

  const blade = new Mesh(
    new ExtrudeGeometry(bladeShape(), {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.005,
      bevelSegments: 3,
      curveSegments: 24,
    }),
    steel,
  );
  blade.rotation.x = -Math.PI / 2;
  blade.position.y = lift;
  blade.scale.z = side;
  blade.castShadow = true;
  half.add(blade);

  const ringRadius = side > 0 ? 0.085 : 0.115;
  const ringCentre = new Vector3(side > 0 ? -0.44 : -0.47, 0.075 + lift, side * (side > 0 ? 0.13 : 0.17));
  const bend = new CatmullRomCurve3([
    new Vector3(-0.05, lift + 0.008, side * 0.01),
    new Vector3(-0.16, lift + 0.03, side * 0.035),
    new Vector3(-0.26, lift + 0.07, side * 0.07),
    ringCentre.clone().add(new Vector3(ringRadius * 0.9, 0, -side * ringRadius * 0.3)),
  ]);
  const arm = new Mesh(new TubeGeometry(bend, 24, 0.026, 12, false), handle);
  arm.castShadow = true;
  half.add(arm);

  const ring = new Mesh(new TorusGeometry(ringRadius, 0.028, 14, 40), handle);
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(ringCentre);
  ring.scale.set(1.2, 1, 1);
  ring.castShadow = true;
  half.add(ring);
  return half;
};

/** Stage 2: tailor's shears cut around every outline in turn, leaving a cut line behind. */
export const Shears = ({ cutPath }: { readonly cutPath: CutPath }) => {
  const built = useBuilt(
    () => {
      const group = new Group();
      const steel = new MeshPhysicalMaterial({
        color: 0xe3e7ea,
        roughness: 0.16,
        metalness: 1,
        envMapIntensity: 1.4,
        clearcoat: 0.4,
        clearcoatRoughness: 0.2,
      });
      const handle = new MeshStandardMaterial({ color: 0x141414, roughness: 0.42, metalness: 0.1 });
      const brass = new MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.28, metalness: 0.95 });

      const shears = new Group();
      const upper = buildHalf(1, steel, handle);
      const lower = buildHalf(-1, steel, handle);
      const pivot = new Mesh(new CylinderGeometry(0.026, 0.026, 0.055, 20), brass);
      pivot.position.y = 0.02;
      shears.add(upper, lower, pivot);
      shears.scale.setScalar(1.35);
      shears.visible = false;
      group.add(shears);

      const cutLineGeometry = new BufferGeometry().setFromPoints(cutPath.points.map((v) => v.clone().setY(0.07)));
      cutLineGeometry.setDrawRange(0, 0);
      const cutLineMaterial = new LineBasicMaterial({ color: 0x2c1c14, transparent: true, opacity: 0.85 });
      const cutLine = new Line(cutLineGeometry, cutLineMaterial);
      group.add(cutLine);
      return { group, shears, upper, lower, cutLine, cutLineMaterial };
    },
    undefined,
    [cutPath],
  );
  const scratch = useMemo(() => ({ at: new Vector3(), ahead: new Vector3(), behind: new Vector3() }), []);

  useAtelierFrame((p) => {
    const { shears, upper, lower, cutLine, cutLineMaterial } = built;
    const progress = segment(p, ...ATELIER_TIMELINE.cut);
    const d = cutDistance(p, cutPath);
    shears.visible = progress > 0 && progress < 1;

    const next = progress > 0 ? sampleCutPath(cutPath, d, scratch.at) : 0;
    cutLine.geometry.setDrawRange(0, next);
    cutLineMaterial.opacity = 0.85 * (1 - segment(p, 0.36, 0.39));
    cutLine.visible = progress > 0 && p < 0.4;
    if (!shears.visible) return;

    // Steer by a look-ahead tangent so corners turn smoothly instead of snapping.
    sampleCutPath(cutPath, Math.min(cutPath.total, d + LOOK_AHEAD), scratch.ahead);
    sampleCutPath(cutPath, Math.max(0, d - LOOK_AHEAD), scratch.behind);
    const dir = scratch.ahead.sub(scratch.behind);
    shears.position.copy(scratch.at).setY(0.085 + Math.sin(d * 6) * 0.004);
    shears.rotation.set(0, -Math.atan2(dir.z, dir.x), 0);
    shears.rotateX(0.14);
    shears.rotateZ(Math.sin(d * STROKES_PER_UNIT * Math.PI * 2) * 0.03);

    // Blades open and close in time with travel: a slow open, a quick snip.
    const stroke = (d * STROKES_PER_UNIT) % 1;
    const open = 0.34 * (stroke < 0.7 ? 1 - stroke / 0.7 : (stroke - 0.7) / 0.3);
    upper.rotation.y = open * 0.5;
    lower.rotation.y = -open * 0.5;
  });

  return <primitive object={built.group} />;
};
