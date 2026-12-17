"use client";

import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NoToneMapping, SRGBColorSpace, type Group, type Object3D } from "three";
import { buildCutPath, layoutPanels, TABLE_TOP, type CutPath, type CuttingLayout } from "@/lib/garment-geometry";
import { Buttons } from "./Buttons";
import { CameraRig, ProgressDriver } from "./CameraRig";
import { CuttingTable } from "./CuttingTable";
import { DressForm } from "./DressForm";
import { FabricRoll } from "./FabricRoll";
import { useFabricMaps } from "./fabric";
import { Garment } from "./Garment";
import { GarmentFinish } from "./GarmentFinish";
import { PatternPieces } from "./PatternPieces";
import { Pins } from "./Pins";
import { SewingMachine } from "./SewingMachine";
import { Shears } from "./Shears";
import { StudioLighting } from "./StudioLighting";
import { TapeMeasure } from "./TapeMeasure";
import { setFrameRequester } from "./atelierStore";
import { FormContext } from "./useAtelierProgress";

const FrameBridge = () => {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    setFrameRequester(() => invalidate());
    invalidate();
    return () => setFrameRequester(null);
  }, [invalidate]);
  return null;
};

/**
 * Compiles every shader before the first frame, off the main thread where the driver allows
 * (KHR_parallel_shader_compile). Pieces that are hidden at the start of the story are made
 * visible for the synchronous part of the call, so they don't stall the scroll when they appear.
 */
const ShaderWarmup = ({ onWarm }: { readonly onWarm: () => void }) => {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    let cancelled = false;
    const hidden: Object3D[] = [];
    scene.traverse((object) => {
      if (object.visible) return;
      hidden.push(object);
      object.visible = true;
    });
    const compiling = gl.compileAsync(scene, camera);
    for (const object of hidden) object.visible = false;
    compiling
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) onWarm();
      });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, onWarm]);
  return null;
};

type SceneProps = { readonly layout: CuttingLayout; readonly cutPath: CutPath };

const FabricScene = ({ layout, cutPath }: SceneProps) => {
  const maps = useFabricMaps();
  const formRef = useRef<Group>(null);
  return (
    <FormContext.Provider value={formRef}>
      {/* The cloth, patterns and shears work on the table top; the dress form stands on the floor. */}
      <group position-y={TABLE_TOP}>
        <FabricRoll layout={layout} maps={maps} />
        <PatternPieces layout={layout} />
        <Shears cutPath={cutPath} />
      </group>
      <DressForm>
        <TapeMeasure />
        <Pins />
        <GarmentFinish layout={layout} maps={maps} />
        <Buttons layout={layout} />
      </DressForm>
      <Garment layout={layout} maps={maps} cutPath={cutPath} />
      <SewingMachine maps={maps} />
    </FormContext.Provider>
  );
};

/** Desktop gets ambient occlusion and MSAA; phones keep only the cheap passes. */
const Effects = ({ rich }: { readonly rich: boolean }) => (
  <EffectComposer multisampling={rich ? 4 : 0} enableNormalPass={false}>
    {rich ? <N8AO aoRadius={0.6} intensity={1.6} distanceFalloff={0.6} halfRes quality="medium" /> : <></>}
    <Bloom mipmapBlur intensity={0.22} luminanceThreshold={0.92} luminanceSmoothing={0.1} />
    <Vignette offset={0.28} darkness={0.42} />
    <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
  </EffectComposer>
);

const isSmallScreen = (): boolean => Math.min(window.innerWidth, window.innerHeight) < 700;

export type AtelierCanvasProps = {
  readonly onReady?: () => void;
};

/** The pinned 3D atelier. Nothing renders until shaders are warm; after that, frames are on demand. */
const AtelierCanvas = ({ onReady }: AtelierCanvasProps) => {
  const small = useMemo(isSmallScreen, []);
  const [degraded, setDegraded] = useState(false);
  const [warm, setWarm] = useState(false);
  const onReadyRef = useRef(onReady);
  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);
  const handleWarm = useCallback(() => {
    setWarm(true);
    onReadyRef.current?.();
  }, []);
  const geometry = useMemo(() => {
    const layout = layoutPanels();
    return { layout, cutPath: buildCutPath(layout) };
  }, []);

  return (
    <Canvas
      aria-hidden
      className="!absolute inset-0"
      frameloop={warm ? "demand" : "never"}
      shadows="percentage"
      dpr={[1, small ? 1.6 : 1.75]}
      camera={{ fov: 34, near: 0.1, far: 120, position: [-7.2, 12, 8] }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false, alpha: false }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = SRGBColorSpace;
        gl.toneMapping = NoToneMapping;
        gl.localClippingEnabled = true;
      }}
    >
      <FrameBridge />
      <ProgressDriver />
      <PerformanceMonitor onDecline={() => setDegraded(true)} flipflops={2} />
      <AdaptiveDpr pixelated={false} />
      <CameraRig />
      <Suspense fallback={null}>
        <StudioLighting shadowMapSize={small ? 1024 : 2048} />
        <CuttingTable layout={geometry.layout} />
        <FabricScene layout={geometry.layout} cutPath={geometry.cutPath} />
        <ShaderWarmup onWarm={handleWarm} />
      </Suspense>
      <Effects rich={!small && !degraded} />
    </Canvas>
  );
};

export default AtelierCanvas;
