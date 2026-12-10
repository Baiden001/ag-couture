"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo, type ReactNode } from "react";
import { CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type Object3D } from "three";
import { ATELIER_SCANS } from "@/lib/assets";
import { segment, smootherstep } from "@/lib/easing";
import { FORM_BOTTOM, UNITS_PER_METRE } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { FRAME_PRIORITY, atelierState, useAtelierFrame, useBuilt, useFormRef } from "./useAtelierProgress";

const { dressForm, formStand } = ATELIER_SCANS.models;
/** The stand's oak base, in the scan's metres. */
const BASE_HEIGHT = 0.13 * UNITS_PER_METRE;

const prepare = (root: Object3D, tune: (material: MeshStandardMaterial) => void): void => {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.castShadow = object.receiveShadow = true;
    const material = object.material;
    if (material instanceof MeshStandardMaterial) tune(material);
  });
};

/** Brushed steel pole and the dark hardboard plate the torso sits on. */
const buildHardware = (): Group => {
  const group = new Group();
  const steel = new MeshPhysicalMaterial({ color: 0xb9bcbf, metalness: 1, roughness: 0.32, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const board = new MeshStandardMaterial({ color: 0x2b2420, roughness: 0.7 });
  const poleLength = FORM_BOTTOM - BASE_HEIGHT + 0.1;
  const pole = new Mesh(new CylinderGeometry(0.045, 0.05, poleLength, 24), steel);
  pole.position.y = BASE_HEIGHT + poleLength / 2 - 0.05;
  const collar = new Mesh(new CylinderGeometry(0.075, 0.075, 0.16, 24), steel);
  collar.position.y = 1.9;
  const plate = new Mesh(new CylinderGeometry(0.5, 0.5, 0.025, 48), board);
  plate.scale.z = 0.9;
  plate.position.y = FORM_BOTTOM + 0.02;
  for (const mesh of [pole, collar, plate]) {
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
};

/**
 * The tailor's dress form: a photoscanned adjustable mannequin on an oak-and-steel stand.
 * It also owns the turntable: its children (tape, pins, stitches, buttons) turn with it,
 * and the garment reads its transform through the shared form ref.
 */
export const DressForm = ({ children }: { readonly children?: ReactNode }) => {
  const formRef = useFormRef();
  const torso = useGLTF(dressForm).scene;
  const stand = useGLTF(formStand).scene;
  const hardware = useBuilt(buildHardware);

  // The glTF scenes are cached by drei, so they are tuned in place once and never disposed here.
  const mannequin = useMemo(() => {
    prepare(torso, (material) => {
      material.roughness = 0.93;
      material.envMapIntensity = 0.6;
    });
    prepare(stand, (material) => {
      material.envMapIntensity = 0.8;
    });
    // The base is in metres, centred on its axis; set on the floor.
    stand.scale.setScalar(UNITS_PER_METRE);
    stand.position.y = 0.05 * UNITS_PER_METRE;
    const group = new Group();
    group.add(torso, stand);
    group.visible = false;
    return group;
  }, [torso, stand]);

  useAtelierFrame((p, time) => {
    const form = formRef.current;
    if (!form) return;
    const turn = smootherstep(segment(p, ...ATELIER_TIMELINE.turn));
    const drift = segment(p, ...ATELIER_TIMELINE.drift) * 0.5 + (atelierState.ambient ? Math.max(0, p - 0.9) * Math.sin(time * 0.3) * 0.6 : 0);
    form.rotation.y = turn * Math.PI * 2 + drift;
    const visible = p > ATELIER_TIMELINE.formAppears;
    form.visible = visible;
    mannequin.visible = visible;
    hardware.visible = visible;
    form.updateMatrixWorld(true);
  }, FRAME_PRIORITY.form);

  return (
    <group ref={formRef}>
      <primitive object={mannequin} />
      <primitive object={hardware} />
      {children}
    </group>
  );
};
