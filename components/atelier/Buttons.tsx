"use client";

import { use, useMemo } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Raycaster,
  TorusGeometry,
  Vector3,
} from "three";
import { segment, smoothstep } from "@/lib/easing";
import { BUTTON_HEIGHTS, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { loadClothBake, type ClothBake } from "./clothBake";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

/** A 15 mm four-hole shell button (world units are ≈27 cm). */
const RADIUS = 0.033;
const THICKNESS = 0.011;
const HOLE = 0.0085;
const HOLES: readonly (readonly [number, number])[] = [
  [-HOLE, HOLE],
  [HOLE, -HOLE],
  [HOLE, HOLE],
  [-HOLE, -HOLE],
];
/** Four passes of the needle: up through one hole, down through the opposite; two crossing bars. */
const PASSES: readonly (readonly [number, number])[] = [
  [0, 1],
  [2, 3],
  [0, 1],
  [2, 3],
];
const NEEDLE_LENGTH = 0.13;
const THREAD_POINTS = 16;
const THREAD_COLOUR = 0x3a2a22;

type Placement = { readonly position: Vector3; readonly normal: Vector3 };

/**
 * Where each button sits on the finished dress: a ray from the front at its height, along centre
 * front, onto the cloth as the bake leaves it, with the surface normal there.
 */
const placeOnCloth = (bake: ClothBake, layout: CuttingLayout): Placement[] => {
  const meshes = bake.panels.map((panel, i) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(panel.frames[panel.frames.length - 1]!, 3));
    geometry.setIndex(layout.panels[i]!.shape.index);
    return new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide }));
  });
  const ray = new Raycaster();
  const placements = BUTTON_HEIGHTS.map((y) => {
    ray.set(new Vector3(0, y, 3), new Vector3(0, 0, -1));
    const hit = ray.intersectObjects(meshes, false)[0];
    const normal = hit?.face?.normal.clone() ?? new Vector3(0, 0, 1);
    if (normal.z < 0) normal.negate();
    const position = hit ? hit.point.clone() : new Vector3(0, y, 0.6);
    return { position: position.addScaledVector(normal, THICKNESS / 2 + 0.017), normal };
  });
  meshes.forEach((mesh) => {
    mesh.geometry.dispose();
    mesh.material.dispose();
  });
  return placements;
};

const buildNeedle = (): Group => {
  const steel = new MeshPhysicalMaterial({ color: 0xd9dde1, metalness: 1, roughness: 0.18, clearcoat: 0.5 });
  const needle = new Group();
  const shaft = new Mesh(new CylinderGeometry(0.0022, 0.0003, NEEDLE_LENGTH, 10), steel);
  shaft.position.y = NEEDLE_LENGTH / 2;
  // The shaft tapers to the point at y = 0; the eye is at the top.
  shaft.rotation.x = Math.PI;
  const eye = new Mesh(new TorusGeometry(0.0026, 0.0008, 6, 14), steel);
  eye.position.y = NEEDLE_LENGTH - 0.004;
  eye.rotation.y = Math.PI / 2;
  needle.add(shaft, eye);
  needle.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return needle;
};

/** Stage 4b: shell buttons sewn on by hand down the placket, needle and thread through their holes. */
export const Buttons = ({ layout }: { readonly layout: CuttingLayout }) => {
  const bake = use(useMemo(loadClothBake, []));
  const built = useBuilt(
    () => {
      const group = new Group();
      const shell = new MeshPhysicalMaterial({
        color: 0xf4f3ee,
        roughness: 0.26,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        iridescence: 0.28,
        iridescenceIOR: 1.5,
        sheen: 0.3,
      });
      const threadMaterial = new MeshStandardMaterial({ color: THREAD_COLOUR, roughness: 0.8 });
      const disc = new CylinderGeometry(RADIUS, RADIUS * 0.96, THICKNESS, 32);
      disc.rotateX(Math.PI / 2);
      const holeGeometry = new CylinderGeometry(0.0022, 0.0022, THICKNESS * 1.02, 10);
      holeGeometry.rotateX(Math.PI / 2);
      const holeMaterial = new MeshStandardMaterial({ color: 0x2a221c, roughness: 0.9 });
      const bar = new CylinderGeometry(0.0009, 0.0009, HOLE * 2 * Math.SQRT2, 6);

      const buttons = placeOnCloth(bake, layout).map(({ position, normal }) => {
        const button = new Group();
        button.position.copy(position);
        button.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), normal);
        const body = new Mesh(disc, shell);
        body.castShadow = body.receiveShadow = true;
        button.add(body);
        HOLES.forEach(([x, y]) => {
          const hole = new Mesh(holeGeometry, holeMaterial);
          hole.position.set(x, y, 0.0002);
          button.add(hole);
        });
        // The two crossing thread bars on the face, one per pair of passes.
        const bars = [0, 1].map((k) => {
          const mesh = new Mesh(bar, threadMaterial);
          mesh.position.z = THICKNESS / 2 + 0.0006;
          mesh.rotation.z = k === 0 ? -Math.PI / 4 : Math.PI / 4;
          mesh.visible = false;
          button.add(mesh);
          return mesh;
        });
        button.visible = false;
        group.add(button);
        return { button, bars, base: position.clone(), normal };
      });

      const needle = buildNeedle();
      needle.visible = false;
      group.add(needle);
      const threadGeometry = new BufferGeometry();
      threadGeometry.setAttribute("position", new BufferAttribute(new Float32Array(THREAD_POINTS * 3), 3));
      const thread = new Line(threadGeometry, new LineBasicMaterial({ color: THREAD_COLOUR }));
      thread.frustumCulled = false;
      thread.visible = false;
      group.add(thread);
      return { group, buttons, needle, thread };
    },
    undefined,
    [bake, layout],
  );
  const scratch = useMemo(
    () => ({ from: new Vector3(), to: new Vector3(), tip: new Vector3(), eye: new Vector3(), control: new Vector3(), point: new Vector3(), axis: new Vector3() }),
    [],
  );

  useAtelierFrame((p) => {
    const { buttons, needle, thread } = built;
    needle.visible = thread.visible = false;
    buttons.forEach(({ button, bars, base, normal }, k) => {
      const t = segment(p, ...staggerRange(ATELIER_TIMELINE.buttons, k));
      button.visible = t > 0;
      if (!button.visible) return;
      // Set down on its mark, then four passes of the needle.
      const place = smoothstep(segment(t, 0, 0.12));
      button.position.copy(base).addScaledVector(normal, (1 - place) * 0.03);
      const sewing = segment(t, 0.12, 0.94) * PASSES.length;
      // Bar b is laid by pass b and doubled by pass b + 2.
      bars.forEach((bar, b) => {
        bar.visible = sewing >= b + 1;
        const doubled = sewing >= b + 3 ? 1.5 : 1;
        bar.scale.set(doubled, 1, doubled);
      });
      if (t <= 0.12 || t >= 0.94) return;

      const pass = Math.min(PASSES.length - 1, Math.floor(sewing));
      const u = sewing - pass;
      const [fromHole, toHole] = PASSES[pass]!;
      const a = HOLES[fromHole]!;
      const b = HOLES[toHole]!;
      scratch.from.set(a[0], a[1], THICKNESS / 2);
      scratch.to.set(b[0], b[1], THICKNESS / 2);
      button.localToWorld(scratch.from);
      button.localToWorld(scratch.to);
      button.parent?.worldToLocal(scratch.from);
      button.parent?.worldToLocal(scratch.to);

      // Up through the first hole and draw the thread out, cross over, then down the second.
      const lift = u < 0.4 ? smoothstep(u / 0.4) : u < 0.62 ? 1 : 1 - smoothstep((u - 0.62) / 0.38);
      const across = smoothstep(segment(u, 0.35, 0.65));
      scratch.tip.lerpVectors(scratch.from, scratch.to, across).addScaledVector(normal, lift * 0.1 - (u > 0.9 ? (u - 0.9) * 0.12 : 0));
      scratch.axis.copy(normal).multiplyScalar(0.8).add(scratch.point.set(0.35, 0.25, 0)).normalize();
      needle.position.copy(scratch.tip);
      needle.quaternion.setFromUnitVectors(scratch.point.set(0, 1, 0), scratch.axis);
      needle.visible = true;

      // Thread: from the hole it came up through, sagging slightly, to the needle's eye.
      scratch.eye.copy(scratch.tip).addScaledVector(scratch.axis, NEEDLE_LENGTH - 0.004);
      scratch.control.lerpVectors(scratch.from, scratch.eye, 0.5).addScaledVector(normal, 0.02).y -= 0.02;
      const position = thread.geometry.getAttribute("position");
      for (let i = 0; i < THREAD_POINTS; i++) {
        const s = i / (THREAD_POINTS - 1);
        const w0 = (1 - s) * (1 - s);
        const w1 = 2 * (1 - s) * s;
        const w2 = s * s;
        position.setXYZ(
          i,
          w0 * scratch.from.x + w1 * scratch.control.x + w2 * scratch.eye.x,
          w0 * scratch.from.y + w1 * scratch.control.y + w2 * scratch.eye.y,
          w0 * scratch.from.z + w1 * scratch.control.z + w2 * scratch.eye.z,
        );
      }
      position.needsUpdate = true;
      thread.visible = true;
    });
  });

  return <primitive object={built.group} />;
};
