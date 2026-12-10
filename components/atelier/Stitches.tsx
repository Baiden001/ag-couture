"use client";

import { useMemo } from "react";
import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from "three";
import { clamp, segment } from "@/lib/easing";
import { SEAMS, sampleSeam } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

/** Stage 4: a needle with gold thread runs each seam in turn, leaving dashed gold stitches. */
export const Stitches = () => {
  const built = useBuilt(() => {
    const group = new Group();
    const stitchMaterial = new LineDashedMaterial({ color: 0xe8c98a, dashSize: 0.05, gapSize: 0.03 });
    const seams = SEAMS.map((seam) => {
      const points = sampleSeam(seam);
      const geometry = new BufferGeometry().setFromPoints(points);
      const line = new Line(geometry, stitchMaterial);
      line.computeLineDistances();
      geometry.setDrawRange(0, 0);
      group.add(line);
      return { line, points };
    });

    const needle = new Group();
    const shaft = new Mesh(
      new CylinderGeometry(0.004, 0.009, 0.34, 10),
      new MeshStandardMaterial({ color: 0xd8dce0, metalness: 1, roughness: 0.2 }),
    );
    shaft.rotation.z = Math.PI / 2.4;
    shaft.castShadow = true;
    needle.add(shaft);
    needle.visible = false;
    group.add(needle);

    const threadGeometry = new BufferGeometry();
    threadGeometry.setAttribute("position", new Float32BufferAttribute(new Float32Array(9), 3));
    const thread = new Line(threadGeometry, new LineBasicMaterial({ color: 0xe8c98a }));
    thread.visible = false;
    group.add(thread);
    return { group, seams, needle, thread };
  });
  const scratch = useMemo(() => ({ ahead: new Vector3() }), []);

  useAtelierFrame((p, time) => {
    const { seams, needle, thread } = built;
    const progress = segment(p, ...ATELIER_TIMELINE.sew);
    const share = 1 / seams.length;
    needle.visible = thread.visible = progress > 0 && progress < 1;
    seams.forEach(({ line, points }, k) => {
      const t = clamp((progress - k * share) / share);
      const count = Math.floor(t * points.length);
      line.geometry.setDrawRange(0, count);
      if (t <= 0 || t >= 1) return;
      const head = points[Math.max(0, count - 1)]!;
      const previous = points[Math.max(0, count - 4)]!;
      needle.position.copy(head).y += 0.05 * Math.abs(Math.sin(time * 16));
      needle.lookAt(scratch.ahead.copy(head).sub(previous).add(head));
      const position = thread.geometry.getAttribute("position");
      position.setXYZ(0, head.x, head.y, head.z);
      position.setXYZ(1, head.x + 0.15, head.y + 0.3, head.z + 0.25);
      position.setXYZ(2, head.x + 0.3, head.y + 0.55, head.z + 0.1);
      position.needsUpdate = true;
    });
  });

  return <primitive object={built.group} />;
};
