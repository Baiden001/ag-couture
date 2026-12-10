"use client";

import { Environment } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Euler, type DirectionalLight, type HemisphereLight, type SpotLight } from "three";
import { ATELIER_SCANS } from "@/lib/assets";
import { segment } from "@/lib/easing";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { useAtelierFrame } from "./useAtelierProgress";

/** Turns the photographed room so its windows sit behind the key light (front right, high). */
const STUDIO_ROTATION = new Euler(0, 2.2, 0);

/**
 * A real room: a photographed studio (HDRI) lights the scene and stands, softly out of focus,
 * behind the table. For the finale the room falls dark and gallery lights take over.
 */
export const StudioLighting = ({ shadowMapSize }: { readonly shadowMapSize: number }) => {
  const scene = useThree((state) => state.scene);
  const hemi = useRef<HemisphereLight>(null);
  const key = useRef<DirectionalLight>(null);
  const rimGold = useRef<DirectionalLight>(null);
  const rimWarm = useRef<DirectionalLight>(null);
  const spot = useRef<SpotLight>(null);
  useEffect(() => {
    const light = key.current;
    if (!light) return;
    light.target.position.set(-3, 0, 0);
    light.target.updateMatrixWorld();
    const s = spot.current;
    if (s) {
      s.target.position.set(0, 3, 0);
      s.target.updateMatrixWorld();
    }
  }, []);

  useAtelierFrame((p) => {
    const night = segment(p, ...ATELIER_TIMELINE.night);
    // The HDRI is a bright daylight room; these levels keep the oak and the cream mannequin from clipping.
    scene.backgroundIntensity = 0.62 - night * 0.6;
    scene.environmentIntensity = 0.55 - night * 0.3;
    if (hemi.current) hemi.current.intensity = 0.15 - night * 0.1;
    if (key.current) key.current.intensity = 1.5 - night * 0.8;
    if (rimGold.current) rimGold.current.intensity = night * 3.2;
    if (rimWarm.current) rimWarm.current.intensity = night * 1.6;
    if (spot.current) spot.current.intensity = night * 90;
  });

  return (
    <>
      <Environment
        files={ATELIER_SCANS.studio}
        background
        backgroundBlurriness={0.32}
        backgroundRotation={STUDIO_ROTATION}
        environmentRotation={STUDIO_ROTATION}
      />
      <hemisphereLight ref={hemi} args={["#fff3e0", "#4a2414", 0.15]} />
      <directionalLight
        ref={key}
        position={[3, 12, 8]}
        intensity={1.5}
        color="#fff0dc"
        castShadow
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
        shadow-camera-left={-13}
        shadow-camera-right={5}
        shadow-camera-top={9}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={4}
      />
      <directionalLight ref={rimGold} position={[-6, 7, -7]} intensity={0} color="#E8C98A" />
      <directionalLight ref={rimWarm} position={[7, 5, -5]} intensity={0} color="#ffd2b0" />
      <spotLight
        ref={spot}
        position={[0, 13, 5]}
        intensity={0}
        distance={30}
        angle={0.42}
        penumbra={0.6}
        decay={1.2}
        color="#fff1dc"
        castShadow={shadowMapSize > 1024}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
      />
    </>
  );
};
