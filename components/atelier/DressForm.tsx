"use client";

import type { ReactNode } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { segment, smootherstep } from "@/lib/easing";
import { TORSO_ROWS, torsoPoint } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { linenTexture, weaveNormalMap } from "./textures";
import { FRAME_PRIORITY, atelierState, useAtelierFrame, useBuilt, useFormRef } from "./useAtelierProgress";

const PI = Math.PI;

const buildTorsoGeometry = (): BufferGeometry => {
  const segments = 72;
  const positions: number[] = [];
  const uvs: number[] = [];
  TORSO_ROWS.forEach((y, j) => {
    for (let i = 0; i <= segments; i++) {
      const theta = (i / segments) * PI * 2;
      const point = j === 0 ? new Vector3(0, y, 0) : torsoPoint(theta, y);
      positions.push(point.x, point.y, point.z);
      uvs.push(i / segments, y / 3);
    }
  });
  const index: number[] = [];
  for (let j = 0; j < TORSO_ROWS.length - 1; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * (segments + 1) + i;
      const b = a + 1;
      const c = a + segments + 1;
      const d = c + 1;
      // Counter-clockwise seen from outside, so normals face out.
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

/** Piping along the seams of the linen cover: centre front/back, sides, princess lines. */
const PIPING_ANGLES: readonly number[] = [PI / 2, (3 * PI) / 2, 0, PI, PI / 2 + 0.42, PI / 2 - 0.42];

/** A turned wooden pole: a lathe profile with beads and a taper. */
const turnedPoleProfile = (): Vector2[] => {
  const points: Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const y = (i / 40) * 2.6;
    const bead = Math.exp(-(((y - 0.15) / 0.05) ** 2)) * 0.03 + Math.exp(-(((y - 2.45) / 0.06) ** 2)) * 0.035;
    points.push(new Vector2(0.05 - y * 0.004 + bead, y));
  }
  return points;
};

const buildForm = (): Group => {
  const form = new Group();
  // UVs run once around the torso (u) and over ~1 unit of height (v): tile the weave finely.
  const linenWeave = weaveNormalMap(128, 24, 1.6);
  linenWeave.repeat.set(12, 9);
  const linen = new MeshPhysicalMaterial({
    map: linenTexture(),
    color: 0xfffaf0,
    normalMap: linenWeave,
    normalScale: new Vector2(0.28, 0.28),
    roughness: 0.9,
    sheen: 0.4,
    sheenRoughness: 0.8,
    sheenColor: 0xfff4e0,
    envMapIntensity: 0.5,
  });
  const wood = new MeshPhysicalMaterial({ color: 0x5b3b22, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const brass = new MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.28, metalness: 0.95 });
  const piping = new MeshStandardMaterial({ color: 0x6b5a46, roughness: 0.8 });
  const rubber = new MeshStandardMaterial({ color: 0x1d1d1d, roughness: 0.4 });

  const torso = new Mesh(buildTorsoGeometry(), linen);
  torso.castShadow = torso.receiveShadow = true;
  form.add(torso);

  PIPING_ANGLES.forEach((theta) => {
    const points: Vector3[] = [];
    for (let y = 3.0; y <= 5.58; y += 0.06) points.push(torsoPoint(theta, y, 0.004));
    form.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 64, 0.008, 6, false), piping));
  });

  const cap = new Mesh(new CylinderGeometry(0.215, 0.215, 0.07, 36), wood);
  cap.position.y = 5.98;
  cap.scale.z = 0.88;
  cap.castShadow = true;
  form.add(cap);
  const knob = new Mesh(new SphereGeometry(0.07, 24, 16), brass);
  knob.position.y = 6.07;
  form.add(knob);

  const base = new Mesh(new CylinderGeometry(1, 1, 0.06, 48), wood);
  base.scale.set(0.57, 1, 0.46);
  base.position.y = 2.92;
  form.add(base);

  const pole = new Mesh(new LatheGeometry(turnedPoleProfile(), 24), wood);
  pole.position.y = 0.32;
  pole.castShadow = true;
  form.add(pole);

  const heightCollar = new Mesh(new CylinderGeometry(0.075, 0.075, 0.12, 24), brass);
  heightCollar.position.y = 1.9;
  form.add(heightCollar);
  const thumbScrew = new Mesh(new TorusGeometry(0.03, 0.009, 8, 20), brass);
  thumbScrew.position.set(0.1, 1.9, 0);
  thumbScrew.rotation.y = PI / 2;
  form.add(thumbScrew);

  const hub = new Mesh(new CylinderGeometry(0.09, 0.11, 0.16, 20), wood);
  hub.position.y = 0.38;
  form.add(hub);

  for (let k = 0; k < 3; k++) {
    const angle = (k * PI * 2) / 3 + PI / 6;
    const end = new Vector3(Math.cos(angle) * 1.05, 0.1, Math.sin(angle) * 1.05);
    const start = new Vector3(0, 0.38, 0);
    const leg = new Mesh(new CylinderGeometry(0.035, 0.045, start.distanceTo(end), 12), wood);
    leg.position.copy(start).lerp(end, 0.5);
    leg.lookAt(end);
    leg.rotateX(PI / 2);
    leg.castShadow = true;
    form.add(leg);
    const caster = new Mesh(new CylinderGeometry(0.06, 0.06, 0.04, 20), rubber);
    caster.position.copy(end).setY(0.06);
    caster.rotation.z = PI / 2;
    caster.rotation.y = angle;
    caster.castShadow = true;
    form.add(caster);
    const fork = new Mesh(new CylinderGeometry(0.02, 0.02, 0.06, 8), brass);
    fork.position.copy(end).setY(0.11);
    form.add(fork);
  }
  form.visible = false;
  return form;
};

/**
 * The tailor's dress form. It also owns the turntable: its children (tape,
 * pins, stitches, buttons) turn with it, and the garment reads its transform
 * through the shared form ref (provided by the scene).
 */
export const DressForm = ({ children }: { readonly children?: ReactNode }) => {
  const formRef = useFormRef();
  const mannequin = useBuilt(buildForm);

  useAtelierFrame((p, time) => {
    const form = formRef.current;
    if (!form) return;
    const turn = smootherstep(segment(p, ...ATELIER_TIMELINE.turn));
    const drift = segment(p, ...ATELIER_TIMELINE.drift) * 0.5 + (atelierState.ambient ? Math.max(0, p - 0.9) * Math.sin(time * 0.3) * 0.6 : 0);
    form.rotation.y = turn * PI * 2 + drift;
    const visible = p > ATELIER_TIMELINE.formAppears;
    form.visible = visible;
    mannequin.visible = visible;
    form.updateMatrixWorld(true);
  }, FRAME_PRIORITY.form);

  return (
    <group ref={formRef}>
      <primitive object={mannequin} />
      {children}
    </group>
  );
};
