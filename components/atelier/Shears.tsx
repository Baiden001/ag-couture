"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import {
  AnimationMixer,
  Box3,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  Vector3,
  type Object3D,
} from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ATELIER_SCANS } from "@/lib/assets";
import { clamp, segment } from "@/lib/easing";
import { sampleCutPath, UNITS_PER_METRE, type CutPath } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, CUT_FOLLOW } from "@/lib/timeline";
import { cutDistance } from "./Garment";
import { atelierState, useAtelierFrame, useBuilt } from "./useAtelierProgress";

const LOOK_AHEAD = 0.22;

/** Blade strokes per world unit travelled: a full snip covers about 6 cm of cloth. */
const STROKES_PER_UNIT = 4.5;

/** Real tailor's shears are about 28 cm long. */
const SHEARS_LENGTH = 0.28 * UNITS_PER_METRE;
/** In the scan's animation the blades are closed at 0 s and fully open at this time. */
const OPEN_TIME = 1.03;

/**
 * Lays the scanned shears flat with the blades pointing along +x and the pivot screw at the
 * origin, so the pivot rides the cut line. The scan's own open/close animation is scrubbed.
 */
const fitShears = (scene: Object3D, length: number): Group => {
  const model = cloneSkeleton(scene);
  model.updateMatrixWorld(true);
  const size = new Box3().setFromObject(model).getSize(new Vector3());
  const scale = length / Math.max(size.x, size.y, size.z);
  model.traverse((object) => {
    if (object instanceof Mesh) object.castShadow = true;
  });
  const flat = new Group();
  flat.add(model);
  flat.rotation.set(-Math.PI / 2, Math.PI, 0, "YXZ");
  flat.scale.setScalar(scale);
  flat.updateMatrixWorld(true);
  const screw = model.getObjectByName("3_high__0");
  const pivot = new Box3().setFromObject(screw ?? model).getCenter(new Vector3());
  const outer = new Group();
  outer.add(flat);
  flat.position.sub(pivot);
  return outer;
};

/** Stage 2: tailor's shears cut around every outline in turn, leaving a cut line behind. */
export const Shears = ({ cutPath }: { readonly cutPath: CutPath }) => {
  const { scene, animations } = useGLTF(ATELIER_SCANS.models.shears);
  const built = useBuilt(
    () => {
      const group = new Group();
      const shears = fitShears(scene, SHEARS_LENGTH);
      shears.visible = false;
      group.add(shears);
      const mixer = new AnimationMixer(shears);
      const clip = animations[0];
      const blades = clip ? mixer.clipAction(clip) : null;
      blades?.play();
      if (blades) blades.paused = true;

      const cutLineGeometry = new BufferGeometry().setFromPoints(cutPath.points.map((v) => v.clone().setY(0.07)));
      cutLineGeometry.setDrawRange(0, 0);
      const cutLineMaterial = new LineBasicMaterial({ color: 0x2c1c14, transparent: true, opacity: 0.85 });
      const cutLine = new Line(cutLineGeometry, cutLineMaterial);
      group.add(cutLine);
      return { group, shears, mixer, blades, cutLine, cutLineMaterial };
    },
    undefined,
    [cutPath, scene, animations],
  );
  const scratch = useMemo(() => ({ at: new Vector3(), ahead: new Vector3(), behind: new Vector3(), sample: new Vector3(), focus: new Vector3() }), []);

  useAtelierFrame((p) => {
    const { shears, mixer, blades, cutLine, cutLineMaterial } = built;
    const progress = segment(p, ...ATELIER_TIMELINE.cut);
    const d = cutDistance(p, cutPath);
    shears.visible = progress > 0 && progress < 1;

    const next = progress > 0 ? sampleCutPath(cutPath, d, scratch.at) : 0;
    cutLine.geometry.setDrawRange(0, next);
    cutLineMaterial.opacity = 0.85 * (1 - segment(p, 0.36, 0.39));
    cutLine.visible = progress > 0 && p < 0.4;

    // Camera focus: the cut path averaged over ~1.2 units, so corners don't jerk the view.
    const { focus } = atelierState;
    focus.weight = segment(p, ...CUT_FOLLOW.easeIn) * (1 - segment(p, ...CUT_FOLLOW.easeOut));
    if (focus.weight > 0) {
      scratch.focus.set(0, 0, 0);
      for (let k = -2; k <= 2; k++) {
        sampleCutPath(cutPath, clamp(d + k * 0.3, 0, cutPath.total), scratch.sample);
        scratch.focus.add(scratch.sample);
      }
      scratch.focus.multiplyScalar(1 / 5);
      shears.parent?.localToWorld(scratch.focus);
      focus.x = scratch.focus.x;
      focus.y = scratch.focus.y;
      focus.z = scratch.focus.z;
    }
    if (!shears.visible) return;

    // Steer by a look-ahead tangent so corners turn smoothly instead of snapping.
    sampleCutPath(cutPath, Math.min(cutPath.total, d + LOOK_AHEAD), scratch.ahead);
    sampleCutPath(cutPath, Math.max(0, d - LOOK_AHEAD), scratch.behind);
    const dir = scratch.ahead.sub(scratch.behind);
    // The lower blade glides on the cloth; the handles ride a little higher.
    shears.position.copy(scratch.at).setY(0.075 + Math.sin(d * 6) * 0.002);
    shears.rotation.set(0, -Math.atan2(dir.z, dir.x), 0);
    shears.rotateX(0.08);
    shears.rotateZ(0.05 + Math.sin(d * STROKES_PER_UNIT * Math.PI * 2) * 0.02);

    // Blades open and close in time with travel: a slow open, a quick snip.
    const stroke = (d * STROKES_PER_UNIT) % 1;
    const open = 0.34 * (stroke < 0.7 ? 1 - stroke / 0.7 : (stroke - 0.7) / 0.3);
    if (blades) {
      blades.time = (open / 0.34) * OPEN_TIME;
      mixer.update(0);
    }
  });

  return <primitive object={built.group} />;
};
