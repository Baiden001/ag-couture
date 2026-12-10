"use client";

import { useMemo } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  Quaternion,
  Vector3,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from "three";
import { segment, smootherstep, smoothstep } from "@/lib/easing";
import { computeNormals, tableUvs, type CutPath, type CuttingLayout } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE, staggerRange } from "@/lib/timeline";
import { createCottonMaterial, type FabricMaps } from "./fabric";
import { useAtelierFrame, useBuilt, useFormRef } from "./useAtelierProgress";

/** Height of each piece above the table; staggered so overlapping pieces never z-fight. */
export const pieceHeight = (index: number): number => 0.066 + index * 0.003;

type ClothUniforms = {
  readonly uTime: { value: number };
  readonly uFlutter: { value: number };
  readonly uSag: { value: number };
  readonly uPhase: { value: number };
};

/**
 * Cloth in flight: travelling waves plus a sag toward the corners, in the
 * panel's flat space (z is the cloth normal). Faded out as the panel wraps.
 */
const CLOTH_VERTEX = /* glsl */ `#include <morphtarget_vertex>
  float clothRadius2 = dot(position.xy, position.xy);
  transformed.z += uFlutter * (
      sin(position.x * 2.4 + uTime * 4.6 + uPhase) * 0.06
    + sin(position.y * 1.7 - uTime * 3.3 + uPhase) * 0.05
    + sin((position.x + position.y) * 4.0 + uTime * 7.0) * 0.015
  ) - uSag * clothRadius2 * 0.06;`;

const CLOTH_UNIFORMS = "uniform float uTime;\nuniform float uFlutter;\nuniform float uSag;\nuniform float uPhase;\n";

const withCloth = (material: Material, uniforms: ClothUniforms): void => {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = CLOTH_UNIFORMS + shader.vertexShader.replace("#include <morphtarget_vertex>", CLOTH_VERTEX);
  };
  material.customProgramCacheKey = () => "agc-cloth";
};

type Piece = {
  readonly mesh: Mesh;
  readonly uniforms: ClothUniforms;
  readonly flatPosition: Vector3;
  readonly flatQuaternion: Quaternion;
};

const buildPiece = (layout: CuttingLayout, maps: FabricMaps, index: number): Piece => {
  const panel = layout.panels[index]!;
  const { shape } = panel;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(shape.flat.slice(), 3));
  geometry.setAttribute("uv", new BufferAttribute(tableUvs(panel), 2));
  geometry.setAttribute("normal", new BufferAttribute(computeNormals(shape.flat, shape.index), 3));
  geometry.setIndex(shape.index);
  geometry.morphAttributes.position = [new BufferAttribute(shape.wrapped, 3)];
  geometry.morphAttributes.normal = [new BufferAttribute(computeNormals(shape.wrapped, shape.index), 3)];

  const uniforms: ClothUniforms = {
    uTime: { value: 0 },
    uFlutter: { value: 0 },
    uSag: { value: 0 },
    uPhase: { value: index * 1.7 },
  };
  const material = createCottonMaterial(maps);
  material.side = DoubleSide;
  withCloth(material, uniforms);

  // Shadows use the same flutter, so the shadow on the floor ripples with the cloth.
  const depthMaterial = new MeshDepthMaterial({ side: DoubleSide });
  withCloth(depthMaterial, uniforms);

  const mesh = new Mesh(geometry, material);
  mesh.customDepthMaterial = depthMaterial;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.updateMorphTargets();
  mesh.frustumCulled = false;
  mesh.visible = false;

  const flatMatrix = new Matrix4()
    .makeTranslation(panel.x, pieceHeight(index), panel.z)
    .multiply(new Matrix4().makeRotationX(-Math.PI / 2));
  const flatPosition = new Vector3();
  const flatQuaternion = new Quaternion();
  flatMatrix.decompose(flatPosition, flatQuaternion, new Vector3());
  mesh.position.copy(flatPosition);
  mesh.quaternion.copy(flatQuaternion);
  return { mesh, uniforms, flatPosition, flatQuaternion };
};

/** How far the shears have cut, as a distance along the cut path. */
export const cutDistance = (p: number, path: CutPath): number => segment(p, ...ATELIER_TIMELINE.cut) * path.total;

/**
 * The nine panels: revealed once their outline is cut, lifted, then flown
 * over to the form in a Bézier arc, sagging and fluttering like cloth, and
 * morphed from flat to wrapped.
 */
export const Garment = ({
  layout,
  maps,
  cutPath,
}: {
  readonly layout: CuttingLayout;
  readonly maps: FabricMaps;
  readonly cutPath: CutPath;
}) => {
  const formRef = useFormRef();
  const built = useBuilt(
    () => {
      const group = new Group();
      const pieces = layout.panels.map((_, i) => buildPiece(layout, maps, i));
      pieces.forEach((piece) => group.add(piece.mesh));
      return { group, pieces };
    },
    maps.shared,
    [layout, maps],
  );
  const scratch = useMemo(
    () => ({
      formPosition: new Vector3(),
      formQuaternion: new Quaternion(),
      formScale: new Vector3(),
      control: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
    }),
    [],
  );

  useAtelierFrame((p, time) => {
    const form = formRef.current;
    if (!form) return;
    form.matrixWorld.decompose(scratch.formPosition, scratch.formQuaternion, scratch.formScale);
    const cut = cutDistance(p, cutPath);

    built.pieces.forEach((piece, i) => {
      const { mesh, uniforms, flatPosition, flatQuaternion } = piece;
      const isCut = cut >= cutPath.lengths[cutPath.panelEnds[i]!]!;
      mesh.visible = isCut && p > ATELIER_TIMELINE.cut[0];
      if (!mesh.visible) return;

      const flight = smootherstep(segment(p, ...staggerRange(ATELIER_TIMELINE.drape, i)));
      const wrap = smoothstep(segment(flight, 0.3, 1));

      mesh.position.copy(flatPosition);
      mesh.quaternion.copy(flatQuaternion);
      mesh.position.y += segment(p, ...ATELIER_TIMELINE.separate) * 0.03;

      if (flight > 0) {
        const { control, a, b, formPosition, formQuaternion } = scratch;
        control.copy(flatPosition).lerp(formPosition, 0.45);
        control.y = Math.max(flatPosition.y, formPosition.y) + 2.6;
        control.z += 1.2;
        a.copy(flatPosition).lerp(control, flight);
        b.copy(control).lerp(formPosition, flight);
        mesh.position.copy(a.lerp(b, flight));
        mesh.quaternion.slerp(formQuaternion, Math.min(1, flight * 1.15));
      }

      uniforms.uTime.value = time;
      uniforms.uFlutter.value = Math.sin(Math.PI * Math.min(1, flight * 1.1)) * (1 - wrap);
      uniforms.uSag.value = Math.sin(Math.PI * segment(flight, 0, 0.5)) * (1 - wrap) * 0.9;
      const influences = mesh.morphTargetInfluences;
      if (influences) influences[0] = wrap;
    });
  });

  return <primitive object={built.group} />;
};
