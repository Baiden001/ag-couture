"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, Fog, type DirectionalLight, type HemisphereLight, type SpotLight } from "three";
import { segment } from "@/lib/easing";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { useAtelierFrame } from "./useAtelierProgress";

const DAY_BACKGROUND = new Color("#c9b088");
const NIGHT_BACKGROUND = new Color("#2a070d");

/** Soft studio: a PMREM of a softbox scene, a key light, then gallery lighting for the finale. */
export const StudioLighting = ({ shadowMapSize }: { readonly shadowMapSize: number }) => {
  const scene = useThree((state) => state.scene);
  const hemi = useRef<HemisphereLight>(null);
  const key = useRef<DirectionalLight>(null);
  const rimGold = useRef<DirectionalLight>(null);
  const rimWarm = useRef<DirectionalLight>(null);
  const spot = useRef<SpotLight>(null);
  const background = useMemo(() => DAY_BACKGROUND.clone(), []);
  const fog = useMemo(() => new Fog(DAY_BACKGROUND.clone(), 22, 60), []);

  useEffect(() => {
    scene.background = background;
    scene.fog = fog;
    return () => {
      scene.background = null;
      scene.fog = null;
    };
  }, [scene, background, fog]);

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
    background.copy(DAY_BACKGROUND).lerp(NIGHT_BACKGROUND, night);
    fog.color.copy(background);
    scene.environmentIntensity = 1 - night * 0.55;
    if (hemi.current) hemi.current.intensity = 0.55 - night * 0.3;
    if (key.current) key.current.intensity = 2.2 - night * 1.1;
    if (rimGold.current) rimGold.current.intensity = night * 3.2;
    if (rimWarm.current) rimWarm.current.intensity = night * 1.6;
    if (spot.current) spot.current.intensity = night * 90;
  });

  return (
    <>
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#6b5544"]} />
        <Lightformer form="rect" intensity={3.2} color="#fff6ea" position={[0, 14, 6]} scale={[10, 6, 1]} target={[0, 2, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#ffe9d2" position={[-12, 6, 4]} scale={[4, 8, 1]} target={[0, 2, 0]} />
        <Lightformer form="rect" intensity={1.1} color="#ffe1c2" position={[12, 7, -4]} scale={[4, 8, 1]} target={[0, 2, 0]} />
        <Lightformer form="ring" intensity={0.6} color="#e8c98a" position={[0, 4, -12]} scale={6} target={[0, 2, 0]} />
      </Environment>
      <hemisphereLight ref={hemi} args={["#fff3e0", "#4a2414", 0.55]} />
      <directionalLight
        ref={key}
        position={[3, 12, 8]}
        intensity={2.2}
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
