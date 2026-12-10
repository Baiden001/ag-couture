import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

const makeCanvas = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas unavailable");
  return [canvas, context];
};

/** Deterministic pseudo-random so textures look the same on every load. */
const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
};

const colorTexture = (canvas: HTMLCanvasElement, repeat?: readonly [number, number]): Texture => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  if (repeat) texture.repeat.set(repeat[0], repeat[1]);
  return texture;
};

/** Kraft paper with fibres and a faint cutting grid. */
export const kraftTexture = (): Texture => {
  const size = 512;
  const [canvas, g] = makeCanvas(size, size);
  const random = seeded(7);
  g.fillStyle = "#d8c29c";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${90 + random() * 60},${60 + random() * 40},30,${random() * 0.08})`;
    g.fillRect(random() * size, random() * size, 1 + random() * 2, 1 + random() * 2);
  }
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = `rgba(110,75,35,${0.04 + random() * 0.06})`;
    g.lineWidth = 0.6;
    g.beginPath();
    const x = random() * size;
    const y = random() * size;
    g.moveTo(x, y);
    g.lineTo(x + (random() - 0.5) * 30, y + (random() - 0.5) * 8);
    g.stroke();
  }
  const cell = size / 4;
  for (let i = 0; i <= 4; i++) {
    g.fillStyle = i % 4 === 0 ? "rgba(110,70,30,.22)" : "rgba(110,70,30,.11)";
    g.fillRect(i * cell - 1, 0, i % 4 === 0 ? 2 : 1, size);
    g.fillRect(0, i * cell - 1, size, i % 4 === 0 ? 2 : 1);
  }
  return colorTexture(canvas, [20, 20]);
};

export const linenTexture = (): Texture => {
  const size = 256;
  const [canvas, g] = makeCanvas(size, size);
  const random = seeded(11);
  g.fillStyle = "#ece3d1";
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < size; i += 2) {
    g.fillStyle = `rgba(120,100,70,${0.04 + random() * 0.05})`;
    g.fillRect(i, 0, 1, size);
    g.fillRect(0, i, size, 1);
  }
  for (let i = 0; i < 600; i++) {
    g.fillStyle = `rgba(90,70,50,${random() * 0.12})`;
    g.fillRect(random() * size, random() * size, 1 + random() * 2, 1);
  }
  return colorTexture(canvas, [6, 6]);
};

export const tapeTexture = (): Texture => {
  const [canvas, g] = makeCanvas(1024, 64);
  g.fillStyle = "#f2c94c";
  g.fillRect(0, 0, 1024, 64);
  g.fillStyle = "#222";
  for (let i = 0; i < 100; i++) {
    const x = (i * 1024) / 100;
    g.fillRect(x, 0, 2, i % 10 === 0 ? 28 : i % 5 === 0 ? 20 : 12);
  }
  g.font = "bold 22px sans-serif";
  for (let i = 0; i < 10; i++) g.fillText(String(i * 10 + 10), (i * 1024) / 10 + 6, 54);
  return colorTexture(canvas);
};

/** A handwritten pattern label in Caveat (redrawn once the web font is ready). */
export const labelTexture = (text: string, fontFamily: string): Texture => {
  const [canvas, g] = makeCanvas(512, 128);
  g.fillStyle = "#5B4630";
  g.font = `600 70px ${fontFamily}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 64);
  const texture = colorTexture(canvas);
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  return texture;
};

/**
 * Woven-cotton normal map: alternating over/under threads, built from a
 * height field and differentiated into tangent-space normals.
 */
export const weaveNormalMap = (size: number, threads: number, depth: number): Texture => {
  const [canvas, g] = makeCanvas(size, size);
  const image = g.createImageData(size, size);
  const random = seeded(3);
  const jitter = Float32Array.from({ length: size * size }, () => random() * 0.08);
  const height = (x: number, y: number): number => {
    const u = (x / size) * threads;
    const v = (y / size) * threads;
    const over = (Math.floor(u * 2) + Math.floor(v * 2)) & 1;
    const warp = Math.abs(Math.sin(Math.PI * u * 2));
    const weft = Math.abs(Math.sin(Math.PI * v * 2));
    return (over ? warp : weft) ** 0.6 + jitter[y * size + x]!;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (height((x + 1) % size, y) - height((x - 1 + size) % size, y)) * depth;
      const dy = (height(x, (y + 1) % size) - height(x, (y - 1 + size) % size)) * depth;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      image.data[i] = (-dx / length / 2 + 0.5) * 255;
      image.data[i + 1] = (-dy / length / 2 + 0.5) * 255;
      image.data[i + 2] = (1 / length / 2 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
};

/** The Caveat family name next/font assigned (hashed), for canvas text. */
export const caveatFamily = (): string => {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--font-caveat").trim();
  return value || "Caveat, cursive";
};
