"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { CatmullRomCurve3, PerspectiveCamera, Vector3 } from "three";
import { clamp, damp, lerp, segment, smoothstep } from "@/lib/easing";
import { CAMERA_CLOSEUPS, CAMERA_FRAMING, CAMERA_KEYFRAMES, CUT_FOLLOW, PROGRESS_DAMPING } from "@/lib/timeline";
import { atelierState, FRAME_PRIORITY } from "./useAtelierProgress";

const PORTRAIT_BREAKPOINT = 760;

/** Eases scroll progress toward its target (≈4.2/s, frame-rate independent) and keeps frames coming while it moves. */
export const ProgressDriver = () => {
  const invalidate = useThree((state) => state.invalidate);
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.1);
    atelierState.time = state.clock.elapsedTime;
    const target = atelierState.locked ?? atelierState.target;
    if (atelierState.locked !== null) atelierState.progress = target;
    else atelierState.progress = damp(atelierState.progress, target, PROGRESS_DAMPING, dt);
    if (Math.abs(target - atelierState.progress) < 1e-5) atelierState.progress = target;
    const moving = atelierState.progress !== target;
    if (atelierState.active && (moving || atelierState.ambient)) invalidate();
  }, FRAME_PRIORITY.progress);
  return null;
};

const closeUpAmount = (p: number): number =>
  Math.max(
    ...CAMERA_CLOSEUPS.map(([start, end]) => {
      const span = (end - start) * 0.35;
      return segment(p, start, start + span) * (1 - segment(p, end - span, end));
    }),
  );

export const CameraRig = () => {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);

  const curves = useMemo(() => {
    const toVector = (v: readonly [number, number, number]) => new Vector3(v[0], v[1], v[2]);
    return {
      position: new CatmullRomCurve3(CAMERA_KEYFRAMES.map((k) => toVector(k[1])), false, "centripetal"),
      target: new CatmullRomCurve3(CAMERA_KEYFRAMES.map((k) => toVector(k[2])), false, "centripetal"),
    };
  }, []);
  const scratch = useMemo(() => ({ position: new Vector3(), target: new Vector3(), follow: new Vector3(), offset: new Vector3() }), []);

  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const portrait = size.width < PORTRAIT_BREAKPOINT || size.height > size.width * 1.1;
    camera.fov = portrait ? CAMERA_FRAMING.portraitFov : CAMERA_FRAMING.desktopFov;
    if (portrait) {
      camera.setViewOffset(size.width, size.height, 0, size.height * CAMERA_FRAMING.portraitOffsetY, size.width, size.height);
    } else {
      camera.setViewOffset(size.width, size.height, -size.width * CAMERA_FRAMING.desktopOffsetX, 0, size.width, size.height);
    }
    camera.updateProjectionMatrix();
  }, [camera, size]);

  useFrame(() => {
    const p = atelierState.progress;
    // Map progress to the spline parameter. Keyframes are spaced in progress, not in arc length,
    // so walk the segments; a light smoothstep blend eases through each without stopping.
    let i = 0;
    while (i < CAMERA_KEYFRAMES.length - 2 && p > CAMERA_KEYFRAMES[i + 1]![0]) i++;
    const from = CAMERA_KEYFRAMES[i]![0];
    const to = CAMERA_KEYFRAMES[i + 1]![0];
    const t = clamp((p - from) / (to - from));
    const u = (i + lerp(t, smoothstep(t), 0.35)) / (CAMERA_KEYFRAMES.length - 1);
    curves.position.getPoint(u, scratch.position);
    curves.target.getPoint(u, scratch.target);

    const portrait = size.width < PORTRAIT_BREAKPOINT || size.height > size.width * 1.1;
    const close = closeUpAmount(p);
    const distance = portrait
      ? lerp(CAMERA_FRAMING.portraitDistance, CAMERA_FRAMING.portraitCloseDistance, close)
      : lerp(CAMERA_FRAMING.desktopDistance, CAMERA_FRAMING.desktopCloseDistance, close);
    scratch.position.sub(scratch.target).multiplyScalar(distance).add(scratch.target);

    // Lean in over the shears while they cut, so the snipping reads at real scale.
    const { focus } = atelierState;
    if (focus.weight > 0) {
      const k = smoothstep(focus.weight);
      const [ox, oy, oz] = CUT_FOLLOW.offset;
      const scale = portrait ? 1.45 : 1;
      scratch.target.lerp(scratch.follow.set(focus.x, focus.y, focus.z), k);
      scratch.position.lerp(scratch.follow.add(scratch.offset.set(ox, oy * scale, oz * scale)), k);
    }

    if (atelierState.ambient) {
      const time = atelierState.time;
      scratch.position.x += Math.sin(time * 0.4) * 0.05;
      scratch.position.y += Math.cos(time * 0.33) * 0.035;
    }
    camera.position.copy(scratch.position);
    camera.lookAt(scratch.target);
  });

  return null;
};
