"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import { clamp, segment, smoothstep } from "@/lib/easing";
import { UNITS_PER_METRE } from "@/lib/garment-geometry";
import { ATELIER_SCANS } from "@/lib/assets";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { createCottonMaterial, type FabricMaps } from "./fabric";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

/**
 * Where the treadle machine stands in the studio. Its operator side faces +z, toward the
 * camera; CAMERA_KEYFRAMES frame the needle at about (4.69, 3.56, −3.19).
 */
const PLACEMENT = { x: 5.2, z: -3.2, rotationY: Math.PI / 2 } as const;

// Everything below is in the machine's own frame, in metres: the arm runs along z (needle at
// −z, hand wheel at +z), the operator sits at −x, and the cloth feeds toward +x.
const NEEDLE = { x: -0.003, z: -0.139 };
const BED_Y = 0.961;
const CABINET = { front: -0.239, back: 0.265 };
/** A straight lockstitch: 2.5 mm per stitch, 1.5 cm seam allowance. */
const STITCH = 0.0025;
const SEAM_ALLOWANCE = 0.015;
const FEED_TOTAL = 0.24;
/** Needle bar travel: from 2.5 cm above its scanned rest to 8 mm through the throat plate. */
const NEEDLE_RISE = 0.025;
const NEEDLE_DIP = 0.008;
const STRIP = { x0: -0.36, x1: 0.4, columns: 96, width: 0.22, rows: 16 };
const MAX_STITCHES = 180;
/** Print UVs count 60 cm tiles (see PRINT_TILE). */
const PRINT_METRES = 0.6;

/** The cloth's resting height: flat on the bed and cabinet, falling away past their edges. */
const clothHeight = (x: number, z: number, layer: number): number => {
  const over = Math.max(0, CABINET.front - x) + Math.max(0, x - CABINET.back);
  const fall = over * Math.min(1, over / 0.03) * 1.6;
  // Soft ripples, flattened under the presser foot.
  const pressed = smoothstep(clamp(Math.abs(x - NEEDLE.x) / 0.06));
  // Ripples only lift the cloth, never sink it into the bed plate.
  const ripple = pressed * (0.0012 * (1 + Math.sin(x * 47 + z * 21)) + 0.0007 * (1 + Math.sin(z * 63 - x * 15)));
  return BED_Y + layer * 0.0009 + ripple - fall;
};

type Strip = { readonly mesh: Mesh; readonly baseX: Float32Array; readonly uv: BufferAttribute };

/** One layer of cloth: a grid over the bed, its edge at the seam allowance (right of the needle). */
const buildStrip = (maps: FabricMaps, layer: number, edgeShift: number): Strip => {
  const { x0, x1, columns, width, rows } = STRIP;
  const count = (columns + 1) * (rows + 1);
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const baseX = new Float32Array(count);
  const edge = NEEDLE.z + SEAM_ALLOWANCE + edgeShift;
  for (let j = 0, v = 0; j <= rows; j++) {
    const z = edge - (j / rows) * width;
    for (let i = 0; i <= columns; i++, v++) {
      const x = x0 + ((x1 - x0) * i) / columns;
      positions.set([x, clothHeight(x, z, layer), z], v * 3);
      uvs.set([x / PRINT_METRES, z / PRINT_METRES], v * 2);
      baseX[v] = x;
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const c = a + columns + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  const uv = new BufferAttribute(uvs, 2);
  geometry.setAttribute("uv", uv);
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = createCottonMaterial(maps);
  material.side = DoubleSide;
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, baseX, uv };
};

/** Re-parents a scanned part under `root` with a pivot at its own centre, so it can spin in place. */
const pivotAtCentre = (root: Object3D, part: Object3D): Group => {
  const centre = new Box3().setFromObject(part).getCenter(new Vector3());
  const pivot = new Group();
  pivot.position.copy(root.worldToLocal(centre));
  root.add(pivot);
  pivot.updateMatrixWorld(true);
  pivot.attach(part);
  return pivot;
};

const buildMachine = (scene: Object3D, maps: FabricMaps) => {
  const machine = new Group();
  const model = scene.clone(true);
  model.traverse((object) => {
    if (object instanceof Mesh) object.castShadow = object.receiveShadow = true;
  });
  machine.add(model);
  machine.updateMatrixWorld(true);

  const needleBar = model.getObjectByName("needleBar");
  const needleCarrier = new Group();
  machine.add(needleCarrier);
  if (needleBar) needleCarrier.attach(needleBar);
  const handwheel = model.getObjectByName("handwheel");
  const driveWheel = model.getObjectByName("driveWheel");
  const handwheelPivot = handwheel ? pivotAtCentre(machine, handwheel) : null;
  const driveWheelPivot = driveWheel ? pivotAtCentre(machine, driveWheel) : null;

  // Two layers, right sides together; the lower one a couple of millimetres proud at the edge.
  const cloth = new Group();
  const strips = [buildStrip(maps, 0, 0.002), buildStrip(maps, 1, 0)];
  strips.forEach((strip) => cloth.add(strip.mesh));
  machine.add(cloth);

  const threadMaterial = new MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.75 });
  const stitchGeometry = new CylinderGeometry(0.00042, 0.00042, STITCH * 0.78, 6);
  stitchGeometry.rotateZ(Math.PI / 2);
  const stitches = new InstancedMesh(stitchGeometry, threadMaterial, MAX_STITCHES);
  stitches.count = 0;
  stitches.frustumCulled = false;
  machine.add(stitches);

  // Upper thread: from the needle's eye up to the guide on the needle bar clamp.
  const threadGeometry = new BufferGeometry();
  threadGeometry.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
  const thread = new Line(threadGeometry, new LineBasicMaterial({ color: 0x3a2a22 }));
  thread.frustumCulled = false;
  machine.add(thread);

  machine.position.set(PLACEMENT.x, 0, PLACEMENT.z);
  machine.rotation.y = PLACEMENT.rotationY;
  machine.scale.setScalar(UNITS_PER_METRE);
  return { group: machine, needleCarrier, handwheelPivot, driveWheelPivot, cloth, strips, stitches, thread };
};

/**
 * Stage 4a: the treadle sewing machine (a scanned antique) runs the side seam. Each stitch the
 * needle bar drops through both layers while the feed waits, then the feed dogs advance the cloth
 * 2.5 mm; the hand wheel turns once per stitch and the treadle's drive wheel follows on the belt.
 */
export const SewingMachine = ({ maps }: { readonly maps: FabricMaps }) => {
  const { scene } = useGLTF(ATELIER_SCANS.models.sewingMachine);
  const built = useBuilt(() => buildMachine(scene, maps), maps.shared, [scene, maps]);
  const scratch = useMemo(
    () => ({ matrix: new Matrix4(), quaternion: new Quaternion(), position: new Vector3(), scale: new Vector3(1, 1, 1), axis: new Vector3(0, 0, 1) }),
    [],
  );

  useAtelierFrame((p) => {
    const { needleCarrier, handwheelPivot, driveWheelPivot, cloth, strips, stitches, thread } = built;
    const [start, end] = ATELIER_TIMELINE.machine;
    cloth.visible = stitches.visible = thread.visible = p > start - 0.03 && p < end + 0.03;

    // Stitch phase: s counts stitches; f is where the needle is within the current one.
    const s = segment(p, start, end) * (FEED_TOTAL / STITCH);
    const k = Math.floor(s);
    const f = s - k;
    const feed = Math.min(FEED_TOTAL, (k + smoothstep(segment(f, 0.62, 1))) * STITCH);
    const needleOffset = -NEEDLE_DIP + (NEEDLE_RISE + NEEDLE_DIP) * (0.5 + 0.5 * Math.cos(f * Math.PI * 2));
    needleCarrier.position.y = needleOffset;
    if (handwheelPivot) handwheelPivot.rotation.z = -s * Math.PI * 2;
    if (driveWheelPivot) driveWheelPivot.rotation.z = (-s * Math.PI * 2) / 3.1;
    if (!cloth.visible) return;

    for (const { baseX, uv } of strips) {
      for (let v = 0; v < baseX.length; v++) uv.setX(v, (baseX[v]! - feed) / PRINT_METRES);
      uv.needsUpdate = true;
    }

    // Stitches laid so far ride along with the cloth, behind the needle.
    const made = Math.min(MAX_STITCHES, Math.floor(feed / STITCH));
    const surface = 2;
    let shown = 0;
    for (let n = 0; n < made; n++) {
      const x = NEEDLE.x + feed - n * STITCH - STITCH / 2;
      if (x > STRIP.x1) continue;
      const y = clothHeight(x, NEEDLE.z, surface) + 0.0002;
      const slope = (clothHeight(x + 0.001, NEEDLE.z, surface) - clothHeight(x - 0.001, NEEDLE.z, surface)) / 0.002;
      scratch.quaternion.setFromAxisAngle(scratch.axis, Math.atan(slope));
      scratch.position.set(x, y, NEEDLE.z);
      scratch.matrix.compose(scratch.position, scratch.quaternion, scratch.scale);
      stitches.setMatrixAt(shown++, scratch.matrix);
    }
    stitches.count = shown;
    stitches.instanceMatrix.needsUpdate = true;

    const eyeY = 0.967 + needleOffset + 0.006;
    const position = thread.geometry.getAttribute("position");
    position.setXYZ(0, NEEDLE.x, Math.max(eyeY, BED_Y + 0.002), NEEDLE.z + 0.001);
    position.setXYZ(1, NEEDLE.x - 0.002, 1.05 + needleOffset, NEEDLE.z + 0.004);
    position.setXYZ(2, NEEDLE.x - 0.006, 1.16, NEEDLE.z + 0.012);
    position.needsUpdate = true;
  });

  return <primitive object={built.group} />;
};
