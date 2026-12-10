import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace, type Texture } from "three";

const makeCanvas = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas unavailable");
  return [canvas, context];
};

const colorTexture = (canvas: HTMLCanvasElement, repeat?: readonly [number, number]): Texture => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  if (repeat) texture.repeat.set(repeat[0], repeat[1]);
  return texture;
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

/** The Caveat family name next/font assigned (hashed), for canvas text. */
export const caveatFamily = (): string => {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--font-caveat").trim();
  return value || "Caveat, cursive";
};
