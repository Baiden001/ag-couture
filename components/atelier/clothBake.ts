/**
 * Loads the baked cloth simulation (scripts/bake-cloth.ts): per panel, a run of
 * frames of vertex positions, from the moment the panel is picked up until the
 * dress has settled after sewing.
 */

const META_URL = "/atelier/cloth.json";
const DATA_URL = "/atelier/cloth.bin";

export type ClothPanelFrames = {
  readonly vertexCount: number;
  /** Global frame index of frames[0]; earlier frames are the same as frames[0]. */
  readonly firstFrame: number;
  readonly frames: readonly Float32Array[];
};

export type ClothBake = {
  /** Scroll progress of global frame 0, and progress per frame. */
  readonly p0: number;
  readonly frameP: number;
  readonly panels: readonly ClothPanelFrames[];
};

type Meta = {
  readonly p0: number;
  readonly frameP: number;
  readonly frames: number;
  readonly min: readonly [number, number, number];
  readonly scale: number;
  readonly offset: number;
  readonly panels: readonly { readonly vertexCount: number; readonly firstFrame: number }[];
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

const parseMeta = (value: unknown): Meta => {
  if (typeof value !== "object" || value === null) throw new Error("cloth.json: not an object");
  const meta = value as Record<string, unknown>;
  const { p0, frameP, frames, min, scale, offset, panels } = meta;
  if (!isNumber(p0) || !isNumber(frameP) || !isNumber(frames) || !isNumber(scale) || !isNumber(offset)) {
    throw new Error("cloth.json: missing timing or quantisation");
  }
  if (!Array.isArray(min)) throw new Error("cloth.json: bad bounds");
  const [minX, minY, minZ] = min as unknown[];
  if (!isNumber(minX) || !isNumber(minY) || !isNumber(minZ)) throw new Error("cloth.json: bad bounds");
  if (!Array.isArray(panels)) throw new Error("cloth.json: no panels");
  const parsedPanels = panels.map((panel: unknown) => {
    const record = (panel ?? {}) as Record<string, unknown>;
    if (!isNumber(record.vertexCount) || !isNumber(record.firstFrame)) throw new Error("cloth.json: bad panel");
    return { vertexCount: record.vertexCount, firstFrame: record.firstFrame };
  });
  return { p0, frameP, frames, min: [minX, minY, minZ], scale, offset, panels: parsedPanels };
};

const gunzip = async (response: Response): Promise<Uint8Array> => {
  if (!response.body) throw new Error("cloth.bin: empty response");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

/** Rebuilds int16 deltas from the low/high byte planes, then integrates them into positions. */
const decode = (meta: Meta, planes: Uint8Array): ClothBake => {
  const count = planes.length / 2;
  const values = new Int16Array(count);
  for (let i = 0; i < count; i++) values[i] = ((planes[count + i]! << 8) | planes[i]!) << 16 >> 16;

  let cursor = 0;
  const panels = meta.panels.map(({ vertexCount, firstFrame }) => {
    const size = vertexCount * 3;
    const held = new Int32Array(size);
    const frames: Float32Array[] = [];
    for (let f = firstFrame; f < meta.frames; f++) {
      const positions = new Float32Array(size);
      for (let v = 0; v < size; v++) {
        held[v] = f === firstFrame ? values[cursor + v]! : held[v]! + values[cursor + v]!;
        positions[v] = (held[v]! + meta.offset) * meta.scale + meta.min[v % 3]!;
      }
      cursor += size;
      frames.push(positions);
    }
    return { vertexCount, firstFrame, frames };
  });
  if (cursor !== count) throw new Error("cloth.bin: size does not match cloth.json");
  return { p0: meta.p0, frameP: meta.frameP, panels };
};

let pending: Promise<ClothBake> | null = null;

/** Fetched once per page; React's `use` suspends on it inside the canvas. */
export const loadClothBake = (): Promise<ClothBake> => {
  pending ??= Promise.all([fetch(META_URL), fetch(DATA_URL)]).then(async ([metaResponse, dataResponse]) => {
    if (!metaResponse.ok || !dataResponse.ok) throw new Error("Could not load the cloth simulation");
    const meta = parseMeta(await metaResponse.json());
    return decode(meta, await gunzip(dataResponse));
  });
  return pending;
};

/** Writes the panel's positions at scroll progress p into `out` (linear between baked frames). */
export const sampleCloth = (bake: ClothBake, panel: ClothPanelFrames, p: number, out: Float32Array): void => {
  const global = (p - bake.p0) / bake.frameP;
  const local = Math.min(Math.max(global - panel.firstFrame, 0), panel.frames.length - 1);
  const i0 = Math.floor(local);
  const t = local - i0;
  const a = panel.frames[i0]!;
  const b = panel.frames[Math.min(i0 + 1, panel.frames.length - 1)]!;
  if (t === 0) {
    out.set(a);
    return;
  }
  for (let v = 0; v < out.length; v++) out[v] = a[v]! + (b[v]! - a[v]!) * t;
};
