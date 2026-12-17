import {
  AmbientLight, BufferAttribute, BufferGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight,
  Mesh, MeshPhysicalMaterial, PerspectiveCamera, MirroredRepeatWrapping, RepeatWrapping, Scene, SRGBColorSpace,
  TextureLoader, WebGLRenderer, NoColorSpace, Color, Vector2, ACESFilmicToneMapping, PCFShadowMap,
  type Texture,
} from "three";
import { CLOTH_COLUMNS, CLOTH_ROWS, fabricPoseAt, writeFabricMesh, STILL_FABRIC, TEXTILES, TEXTILE_ASSETS,
  type FabricInteraction, type Textile } from "@/lib/editorial-fabric";
import { isSoftwareRenderer, webglContextOptions } from "@/lib/webgl";

export type FabricRenderer = {
  readonly draw: (progress: number, time: number, arrival: number, interaction?: FabricInteraction) => void;
  readonly dispose: () => void;
};

/** One woven cotton surface, with a real perspective approach and self-shadowing.
 * Original fashion photographs remain separate from the render. */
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
  renderer.toneMappingExposure = 1.02;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  canvas.className = "editorial-fabric-canvas";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new Scene();
  // One world unit at the resting plane fills the viewport height. Moving
  // toward z=.7 during the wipe produces a genuine perspective macro view.
  const cameraDistance = 3.2;
  const camera = new PerspectiveCamera(2 * Math.atan(.5 / cameraDistance) * 180 / Math.PI, 1, 0.08, 12);
  camera.position.set(0, 0, cameraDistance);
  const ambient = new AmbientLight("#fff2df", 0.40);
  const hemi = new HemisphereLight("#fff5eb", "#54343b", 0.66);
  const key = new DirectionalLight("#fff0dc", 2.15);
  key.position.set(-1.1, 1.25, 2.5);
  key.castShadow = true;
  const shadowSize = host.clientWidth < 650 ? 512 : 1024;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.left = -2.0;
  key.shadow.camera.right = 2.0;
  key.shadow.camera.top = 2.0;
  key.shadow.camera.bottom = -2.0;
  key.shadow.camera.near = 0.1;
  key.shadow.camera.far = 7;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.012;
  const fill = new DirectionalLight("#dae6fc", 0.44);
  fill.position.set(1.4, -0.5, 1.3);
  const rim = new DirectionalLight("#ffdfb2", 1.08);
  rim.position.set(0.6, 1.0, -1.6);
  scene.add(ambient, hemi, key, fill, rim, key.target);

  const positions = new Float32Array((CLOTH_COLUMNS + 1) * (CLOTH_ROWS + 1) * 3);
  const uv = new Float32Array((CLOTH_COLUMNS + 1) * (CLOTH_ROWS + 1) * 2);
  const indices: number[] = [];
  for (let j = 0; j <= CLOTH_ROWS; j++) {
    for (let i = 0; i <= CLOTH_COLUMNS; i++) {
      const index = j * (CLOTH_COLUMNS + 1) + i;
      uv[index * 2] = i / CLOTH_COLUMNS;
      uv[index * 2 + 1] = j / CLOTH_ROWS;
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
  const loaded: Texture[] = [];
  const load = async (path: string) => { const tex = await loader.loadAsync(path); loaded.push(tex); return tex; };
  let maps: Record<Textile, Texture>, normal: Texture, roughness: Texture;
  try {
    const [patchwork, ember, oyoe, weave, rough] = await Promise.all([
      ...TEXTILES.map((name) => load(TEXTILE_ASSETS[name].map)),
      load("/atelier/poplin-normal.jpg"),
      load("/atelier/poplin-rough.jpg"),
    ]);
    maps = { patchwork: patchwork!, ember: ember!, oyoe: oyoe! };
    normal = weave!; roughness = rough!;
  } catch (error) {
    loaded.forEach((tex) => tex.dispose());
    geometry.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    throw error;
  }
  for (const textile of TEXTILES) {
    const texture = maps[textile];
    texture.wrapS = texture.wrapT = textile === "patchwork" ? RepeatWrapping : MirroredRepeatWrapping;
    const [repeatX, repeatY] = TEXTILE_ASSETS[textile].repeat;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.colorSpace = SRGBColorSpace;
  }
  for (const texture of [normal, roughness]) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.colorSpace = NoColorSpace;
    texture.repeat.set(6.0, 2.4);
  }
  const material = new MeshPhysicalMaterial({
    map: maps.patchwork, normalMap: normal, normalScale: new Vector2(0.35, 0.35),
    roughnessMap: roughness, side: DoubleSide, roughness: 0.90, metalness: 0,
    sheen: 0.23, sheenRoughness: 0.82, sheenColor: new Color("#d8c6b2"), specularIntensity: 0.20,
  });
  const cloth = new Mesh(geometry, material);
  cloth.frustumCulled = false;
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  const group = new Group();
  group.add(cloth);
  scene.add(group);
  let aspect = 1;
  let lastT = Number.NaN;
  let lastMomentum = 0;
  let lastFrame = -1;
  let currentTextile: Textile = "patchwork";
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    lastT = Number.NaN;
    lastFrame = -1;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  host.appendChild(canvas);

  const draw = (progress: number, time: number, arrival: number, interaction: FabricInteraction = STILL_FABRIC) => {
    const pose = fabricPoseAt(progress, arrival, interaction);
    canvas.style.opacity = String(pose.opacity);
    if (pose.opacity < 0.002) return;
    // One render per twentieth to thirtieth of a second, including the shadow
    // pass. The user's input itself is damped at the browser's native rate.
    const frame = Math.floor(time * 30);
    if (frame === lastFrame) return;
    lastFrame = frame;
    if (currentTextile !== pose.textile) {
      currentTextile = pose.textile;
      material.map = maps[currentTextile];
    }
    const perspective = (cameraDistance - pose.z) / cameraDistance;
    group.position.set(pose.x * aspect * perspective, pose.y * perspective, pose.z);
    group.rotation.set(pose.tiltX, pose.tiltY, pose.angle);
    group.scale.setScalar(pose.scale);
    key.position.set(-1.08 + interaction.pointerX * .20 + interaction.momentum * .09, 1.25 + interaction.pointerY * .12, 2.5);
    key.intensity = 2.15 + pose.macro * .15;
    material.normalScale.setScalar(.35 + pose.macro * .08);
    const sampled = frame / 30;
    if (sampled !== lastT || Math.abs(lastMomentum - interaction.momentum) > .008) {
      lastT = sampled;
      lastMomentum = interaction.momentum;
      writeFabricMesh(positions, sampled, interaction.momentum);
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
      loaded.forEach((texture) => texture.dispose());
      key.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
