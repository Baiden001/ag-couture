import {
  AmbientLight, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight,
  Mesh, MeshPhysicalMaterial, OrthographicCamera, RepeatWrapping, Scene, SRGBColorSpace,
  TextureLoader, WebGLRenderer, NoColorSpace, Color, Vector2, ACESFilmicToneMapping,
} from "three";
import { CLOTH_COLUMNS, CLOTH_ROWS, fabricPoseAt, fabricVertex } from "@/lib/editorial-fabric";
import { isSoftwareRenderer, webglContextOptions } from "@/lib/webgl";

export type FabricRenderer = {
  readonly draw: (progress: number, time: number, arrival: number) => void;
  readonly dispose: () => void;
};

/** A single lightweight, physically shaded fabric surface; no fashion model is generated. */
export async function mountFabricRenderer(host: HTMLElement): Promise<FabricRenderer> {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power", ...webglContextOptions() });
  if (!context || isSoftwareRenderer(context)) {
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    throw new Error("Hardware WebGL2 unavailable");
  }
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true, powerPreference: "low-power" });
  } catch (error) {
    context.getExtension("WEBGL_lose_context")?.loseContext();
    throw error;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  canvas.className = "editorial-fabric-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 0.5, -0.5, 0.01, 15);
  camera.position.set(0, 0, 4);
  const soft = new AmbientLight("#fff2df", 0.64);
  const hemi = new HemisphereLight("#fff5e6", "#4a2730", 0.62);
  const key = new DirectionalLight("#fff1d8", 2.45);
  key.position.set(-1.0, 1.16, 2.4);
  const fill = new DirectionalLight("#e4edff", 0.55);
  fill.position.set(1.3, -0.6, 1.4);
  const rim = new DirectionalLight("#ffdbb0", 1.7);
  rim.position.set(0.7, 0.9, -1.7);
  scene.add(soft, hemi, key, fill, rim);

  const positions = new Float32Array((CLOTH_COLUMNS + 1) * (CLOTH_ROWS + 1) * 3);
  const uv = new Float32Array((CLOTH_COLUMNS + 1) * (CLOTH_ROWS + 1) * 2);
  const indices: number[] = [];
  for (let j = 0; j <= CLOTH_ROWS; j++) {
    for (let i = 0; i <= CLOTH_COLUMNS; i++) {
      const index = j * (CLOTH_COLUMNS + 1) + i;
      uv[index * 2] = i / CLOTH_COLUMNS * 2.4;
      uv[index * 2 + 1] = j / CLOTH_ROWS * 0.95;
      if (i < CLOTH_COLUMNS && j < CLOTH_ROWS) {
        const a = index, b = index + 1, c = index + CLOTH_COLUMNS + 1, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(positions, 3);
  geometry.setAttribute("position", position);
  geometry.setAttribute("uv", new BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const loader = new TextureLoader();
  let print, normal;
  try {
    [print, normal] = await Promise.all([
      loader.loadAsync("/hero/dara-fabric.webp"),
      loader.loadAsync("/atelier/poplin-normal.jpg"),
    ]);
  } catch (error) {
    geometry.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  for (const texture of [print, normal]) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.colorSpace = texture === print ? SRGBColorSpace : NoColorSpace;
  }
  normal.repeat.set(2.1, 2.1);
  const material = new MeshPhysicalMaterial({
    map: print, normalMap: normal, normalScale: new Vector2(0.34, 0.34),
    side: DoubleSide, roughness: 0.76, metalness: 0, sheen: 0.18,
    sheenRoughness: 0.78, sheenColor: new Color("#d5c5b2"), specularIntensity: 0.30,
  });
  const cloth = new Mesh(geometry, material);
  cloth.frustumCulled = false;
  const group = new Group();
  group.add(cloth);
  scene.add(group);
  let aspect = 1;
  let lastT = Number.NaN;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    aspect = w / h;
    camera.left = -aspect / 2;
    camera.right = aspect / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    lastT = Number.NaN;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  host.appendChild(canvas);

  const draw = (progress: number, time: number, arrival: number) => {
    const pose = fabricPoseAt(progress, arrival);
    canvas.style.opacity = String(pose.opacity);
    if (pose.opacity < 0.002) return;
    group.position.set(pose.x * aspect, pose.y, 0);
    group.rotation.z = pose.angle;
    group.scale.setScalar(pose.scale);
    // Recompute the modest mesh at 30 fps, not on every high-refresh rAF.
    const sampled = Math.floor(time * 30) / 30;
    if (sampled !== lastT) {
      lastT = sampled;
      let k = 0;
      for (let j = 0; j <= CLOTH_ROWS; j++) for (let i = 0; i <= CLOTH_COLUMNS; i++) {
        const [x, y, z] = fabricVertex(i / CLOTH_COLUMNS, j / CLOTH_ROWS, sampled);
        positions[k++] = x;
        positions[k++] = y;
        positions[k++] = z;
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    renderer.render(scene, camera);
  };
  return {
    draw,
    dispose: () => {
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      print.dispose();
      normal.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
