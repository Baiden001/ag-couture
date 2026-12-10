/**
 * Pure geometry for the dress form and the Dara dress: body and garment
 * profiles, the panel builder (flat pattern shape + wrapped shape) and the
 * cutting layout. No rendering here, so it can be tested in Node.
 *
 * Units: one unit ≈ 30 cm. The form stands on the floor at the origin; the
 * waist is at y = 4.35. The cutting table sits to the left (x ≈ −7.2).
 */
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { clamp, lerp, segment } from "./easing.ts";

const PI = Math.PI;

/** Torso cross-sections: [y, half-width, half-depth, forward bust offset]. */
const TORSO: readonly (readonly [number, number, number, number])[] = [
  [2.95, 0.56, 0.45, 0],
  [3.1, 0.66, 0.53, 0],
  [3.4, 0.72, 0.57, 0],
  [3.8, 0.64, 0.5, 0],
  [4.2, 0.53, 0.41, 0.01],
  [4.35, 0.51, 0.4, 0.01],
  [4.65, 0.57, 0.46, 0.03],
  [4.95, 0.66, 0.53, 0.06],
  [5.15, 0.66, 0.47, 0.04],
  [5.34, 0.72, 0.36, 0],
  [5.46, 0.7, 0.29, 0],
  [5.54, 0.45, 0.23, 0],
  [5.6, 0.22, 0.19, 0],
  [5.95, 0.2, 0.17, 0],
];

/** Column-skirt cross-sections, waist down: [y, half-width, half-depth]. */
const SKIRT: readonly (readonly [number, number, number])[] = [
  [4.35, 0.55, 0.44],
  [4.0, 0.62, 0.5],
  [3.6, 0.75, 0.6],
  [3.3, 0.78, 0.62],
  [2.6, 0.8, 0.64],
  [1.6, 0.83, 0.66],
  [0.55, 0.88, 0.7],
];

export const WAIST_Y = 4.35;
export const BUST_Y = 4.95;
export const HEM_Y = 0.55;
export const NECK_Y = 5.6;
export const SHOULDER_Y = 5.34;

/** Rows of the torso mesh, bottom to top. */
export const TORSO_ROWS: readonly number[] = [
  2.94, 2.95, 3.0, 3.1, 3.25, 3.4, 3.6, 3.8, 4.0, 4.2, 4.35, 4.5, 4.65, 4.8, 4.95, 5.05, 5.15, 5.25, 5.34, 5.4, 5.46,
  5.5, 5.54, 5.57, 5.6, 5.7, 5.85, 5.95,
];

/** Linear interpolation in a profile table keyed by y (ascending or descending). */
export const sampleProfile = (table: readonly (readonly number[])[], y: number): number[] => {
  const first = table[0];
  const last = table[table.length - 1];
  if (!first || !last) throw new Error("Empty profile table");
  for (let i = 0; i < table.length - 1; i++) {
    const a = table[i];
    const b = table[i + 1];
    if (!a || !b) continue;
    const lo = Math.min(a[0]!, b[0]!);
    const hi = Math.max(a[0]!, b[0]!);
    if (y >= lo && y <= hi) {
      const k = (y - a[0]!) / (b[0]! - a[0]!);
      return a.slice(1).map((v, j) => lerp(v, b[j + 1]!, k));
    }
  }
  const ascending = first[0]! < last[0]!;
  const beyondTop = ascending ? y > last[0]! : y > first[0]!;
  const edge = ascending ? (beyondTop ? last : first) : beyondTop ? first : last;
  return edge.slice(1);
};

const signedPow = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;

/**
 * A point on the torso surface. Cross-sections are superellipses: rounder at the
 * waist, squarer across the shoulders (exponent 2.7 between y 5.25 and 5.56).
 */
export const torsoPoint = (theta: number, y: number, offset = 0): Vector3 => {
  const [halfWidth = 0, halfDepth = 0, bust = 0] = sampleProfile(TORSO, y);
  const n = y > 5.25 && y < 5.56 ? 2.7 : 2.15;
  return new Vector3(
    signedPow(Math.cos(theta), 2 / n) * (halfWidth + offset),
    y,
    signedPow(Math.sin(theta), 2 / n) * (halfDepth + offset) + bust * Math.max(0, Math.sin(theta)),
  );
};

/** A point on the column skirt, with soft folds that deepen toward the hem. */
export const skirtPoint = (theta: number, y: number, offset = 0): Vector3 => {
  const [halfWidth = 0, halfDepth = 0] = sampleProfile(SKIRT, y);
  const depth = segment(3.3 - y, 0, 2.6);
  const fold = depth * 0.035 * Math.sin(theta * 7 + 1.3) + depth * 0.015 * Math.sin(theta * 13);
  return new Vector3(Math.cos(theta) * (halfWidth + offset + fold), y, Math.sin(theta) * (halfDepth + offset + fold));
};

/** The dress surface: bodice above the waist, skirt below. θ = π/2 is centre front. */
export const garmentPoint = (theta: number, y: number, offset = 0.035): Vector3 =>
  y >= WAIST_Y ? torsoPoint(theta, y, offset + 0.002) : skirtPoint(theta, y, offset - 0.029);

const SLEEVE_TOP = new Vector3(0.7, 5.36, -0.02);
const SLEEVE_CUFF = new Vector3(0.93, 3.9, 0.07);

/** Balloon sleeve radius along its length (t: 0 shoulder → 1 cuff), with gathers. */
export const sleeveRadius = (t: number, phi: number): number => {
  let r: number;
  if (t < 0.2) r = lerp(0.19, 0.225, t / 0.2);
  else if (t < 0.55) r = lerp(0.225, 0.255, (t - 0.2) / 0.35);
  else if (t < 0.86) r = lerp(0.255, 0.135, (t - 0.55) / 0.31);
  else if (t < 0.9) r = lerp(0.135, 0.115, (t - 0.86) / 0.04);
  else r = 0.118;
  if (t > 0.84) r += 0.012 * Math.sin(phi * 15);
  else if (t > 0.25) r += 0.008 * Math.sin(phi * 9 + t * 6);
  return r;
};

export const sleevePoint = (side: 1 | -1, phi: number, t: number): Vector3 => {
  const top = SLEEVE_TOP.clone();
  const cuff = SLEEVE_CUFF.clone();
  top.x *= side;
  cuff.x *= side;
  const axis = top.clone().lerp(cuff, t);
  axis.x += side * 0.07 * Math.sin(PI * t);
  const tangent = cuff.clone().sub(top).normalize();
  const n1 = tangent.clone().cross(new Vector3(0, 0, 1)).normalize();
  const n2 = n1.clone().cross(tangent).normalize();
  const r = sleeveRadius(t, phi);
  return axis.add(n1.multiplyScalar(Math.cos(phi) * r)).add(n2.multiplyScalar(Math.sin(phi) * r));
};

export const collarPoint = (u: number, v: number): Vector3 => {
  const theta = u * PI * 2;
  return new Vector3(Math.cos(theta) * (0.25 - v * 0.01), lerp(5.72, NECK_Y - 0.02, v), Math.sin(theta) * (0.22 - v * 0.01));
};

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------

export type PanelId =
  | "bodiceFrontRight"
  | "bodiceFrontLeft"
  | "bodiceBack"
  | "skirtFrontRight"
  | "skirtFrontLeft"
  | "skirtBack"
  | "sleeveRight"
  | "sleeveLeft"
  | "collar";

export type PanelDefinition = {
  readonly id: PanelId;
  /** Handwritten label on the tissue pattern; empty for none. */
  readonly label: string;
  readonly surface: (u: number, v: number) => Vector3;
  readonly columns: number;
  readonly rows: number;
  readonly isSleeve: boolean;
};

export const PANEL_DEFINITIONS: readonly PanelDefinition[] = [
  {
    id: "bodiceFrontRight",
    label: "front bodice",
    surface: (u, v) => garmentPoint(lerp(0, PI / 2, u), lerp(NECK_Y, WAIST_Y, v)),
    columns: 18,
    rows: 14,
    isSleeve: false,
  },
  {
    id: "bodiceFrontLeft",
    label: "front bodice",
    surface: (u, v) => garmentPoint(lerp(PI / 2, PI, u), lerp(NECK_Y, WAIST_Y, v)),
    columns: 18,
    rows: 14,
    isSleeve: false,
  },
  {
    id: "bodiceBack",
    label: "back bodice",
    surface: (u, v) => garmentPoint(lerp(PI, 2 * PI, u), lerp(NECK_Y, WAIST_Y, v)),
    columns: 34,
    rows: 14,
    isSleeve: false,
  },
  {
    id: "skirtFrontRight",
    label: "skirt front",
    surface: (u, v) => garmentPoint(lerp(0, PI / 2, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 18,
    rows: 36,
    isSleeve: false,
  },
  {
    id: "skirtFrontLeft",
    label: "skirt front",
    surface: (u, v) => garmentPoint(lerp(PI / 2, PI, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 18,
    rows: 36,
    isSleeve: false,
  },
  {
    id: "skirtBack",
    label: "skirt back",
    surface: (u, v) => garmentPoint(lerp(PI, 2 * PI, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 34,
    rows: 36,
    isSleeve: false,
  },
  {
    id: "sleeveRight",
    label: "sleeve",
    surface: (u, v) => sleevePoint(1, u * PI * 2, v),
    columns: 24,
    rows: 26,
    isSleeve: true,
  },
  {
    id: "sleeveLeft",
    label: "sleeve",
    surface: (u, v) => sleevePoint(-1, u * PI * 2 + PI, v),
    columns: 24,
    rows: 26,
    isSleeve: true,
  },
  { id: "collar", label: "", surface: collarPoint, columns: 40, rows: 2, isSleeve: false },
];

export type PanelShape = {
  /** Flat pattern positions (z = 0), centred on the panel's middle column. */
  readonly flat: Float32Array;
  /** Wrapped positions on the form. */
  readonly wrapped: Float32Array;
  readonly index: number[];
  readonly columns: number;
  readonly rows: number;
};

/**
 * Builds a panel as a grid. The flat shape is "unrolled" from the wrapped
 * one by laying out real arc lengths, so the cloth keeps its true size.
 */
export const buildPanelShape = (
  surface: (u: number, v: number) => Vector3,
  columns: number,
  rows: number,
): PanelShape => {
  const points: Vector3[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) points.push(surface(i / columns, j / rows));
  const at = (i: number, j: number): Vector3 => points[j * (columns + 1) + i]!;

  const flat = new Float32Array(points.length * 3);
  const wrapped = new Float32Array(points.length * 3);
  const mid = Math.floor(columns / 2);

  const rowLengths = [0];
  for (let j = 1; j <= rows; j++) rowLengths.push(rowLengths[j - 1]! + at(mid, j).distanceTo(at(mid, j - 1)));
  const height = rowLengths[rows]!;

  for (let j = 0; j <= rows; j++) {
    const columnLengths = [0];
    for (let i = 1; i <= columns; i++) columnLengths.push(columnLengths[i - 1]! + at(i, j).distanceTo(at(i - 1, j)));
    for (let i = 0; i <= columns; i++) {
      const k = (j * (columns + 1) + i) * 3;
      flat[k] = columnLengths[i]! - columnLengths[mid]!;
      flat[k + 1] = height / 2 - rowLengths[j]!;
      flat[k + 2] = 0;
      const w = at(i, j);
      wrapped[k] = w.x;
      wrapped[k + 1] = w.y;
      wrapped[k + 2] = w.z;
    }
  }

  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const a = j * (columns + 1) + i;
      const b = a + 1;
      const c = a + columns + 1;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  return { flat, wrapped, index, columns, rows };
};

export const computeNormals = (positions: Float32Array, index: readonly number[]): Float32Array => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex([...index]);
  geometry.computeVertexNormals();
  const normals = geometry.getAttribute("normal").array;
  geometry.dispose();
  return Float32Array.from(normals);
};

/**
 * Makes the fabric's face point outward on the form and up on the table, by
 * mirroring the flat shape and/or flipping the winding as needed.
 */
export const orientPanel = (shape: PanelShape, isSleeve: boolean): void => {
  const wrappedNormals = computeNormals(shape.wrapped, shape.index);
  const flatNormals = computeNormals(shape.flat, shape.index);
  const vertexCount = shape.wrapped.length / 3;
  const k = Math.floor(vertexCount / 2) * 3;
  const px = shape.wrapped[k]!;
  const pz = shape.wrapped[k + 2]!;
  const axisX = isSleeve ? Math.sign(px) * 0.85 : 0;
  const outward = wrappedNormals[k]! * (px - axisX) + wrappedNormals[k + 2]! * pz;
  if (outward > 0 !== flatNormals[k + 2]! > 0) {
    for (let i = 0; i < shape.flat.length; i += 3) shape.flat[i] = -shape.flat[i]!;
  }
  if (outward < 0) {
    for (let i = 0; i < shape.index.length; i += 3) {
      const t = shape.index[i]!;
      shape.index[i] = shape.index[i + 1]!;
      shape.index[i + 1] = t;
    }
  }
};

export type Bounds = { readonly width: number; readonly height: number; readonly cx: number; readonly cy: number };

export const flatBounds = (flat: Float32Array): Bounds => {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < flat.length; i += 3) {
    x0 = Math.min(x0, flat[i]!);
    x1 = Math.max(x1, flat[i]!);
    y0 = Math.min(y0, flat[i + 1]!);
    y1 = Math.max(y1, flat[i + 1]!);
  }
  return { width: x1 - x0, height: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};

// ---------------------------------------------------------------------------
// Cutting layout
// ---------------------------------------------------------------------------

export const TABLE_X = -7.2;
/** World units per repeat of the fabric print. */
export const PRINT_TILE = 1 / 0.9;

export type PlacedPanel = {
  readonly definition: PanelDefinition;
  readonly shape: PanelShape;
  readonly bounds: Bounds;
  /** Where the flat panel's local origin sits on the table (world x, z). */
  readonly x: number;
  readonly z: number;
};

export type CuttingLayout = {
  readonly panels: readonly PlacedPanel[];
  /** The unrolled cloth size, with a margin. */
  readonly sheetWidth: number;
  readonly sheetDepth: number;
};

/** Shelf-packs the pieces onto the cloth, tallest first. */
export const layoutPanels = (maxWidth = 5.4, gap = 0.16): CuttingLayout => {
  const built = PANEL_DEFINITIONS.map((definition) => {
    const shape = buildPanelShape(definition.surface, definition.columns, definition.rows);
    orientPanel(shape, definition.isSleeve);
    return { definition, shape, bounds: flatBounds(shape.flat) };
  });

  const slots = new Map<number, { px: number; py: number }>();
  let sx = 0;
  let sy = 0;
  let shelf = 0;
  let sheetWidth = 0;
  const order = built.map((_, i) => i).sort((a, b) => built[b]!.bounds.height - built[a]!.bounds.height);
  for (const i of order) {
    const { bounds } = built[i]!;
    if (sx + bounds.width > maxWidth) {
      sx = 0;
      sy += shelf + gap;
      shelf = 0;
    }
    slots.set(i, { px: sx + bounds.width / 2, py: sy + bounds.height / 2 });
    sx += bounds.width + gap;
    shelf = Math.max(shelf, bounds.height);
    sheetWidth = Math.max(sheetWidth, sx - gap);
  }
  const sheetDepth = sy + shelf;

  const panels = built.map((b, i) => {
    const slot = slots.get(i)!;
    return {
      ...b,
      x: TABLE_X - sheetWidth / 2 + slot.px - b.bounds.cx,
      z: -sheetDepth / 2 + slot.py + b.bounds.cy,
    };
  });
  return { panels, sheetWidth: sheetWidth + 0.5, sheetDepth: sheetDepth + 0.5 };
};

/**
 * UVs that make each piece keep the exact part of the print it was cut from:
 * they are the piece's position on the table, in print repeats.
 */
export const tableUvs = (panel: PlacedPanel): Float32Array => {
  const { flat } = panel.shape;
  const uv = new Float32Array((flat.length / 3) * 2);
  for (let i = 0, k = 0; i < flat.length; i += 3, k += 2) {
    uv[k] = (panel.x + flat[i]!) * PRINT_TILE;
    uv[k + 1] = (-panel.z + flat[i + 1]!) * PRINT_TILE;
  }
  return uv;
};

/** The outline of a flat panel, as a closed loop of local (x, y) points. */
export const panelOutline = (shape: PanelShape): Vector3[] => {
  const { flat, columns, rows } = shape;
  const point = (i: number, j: number): Vector3 => {
    const k = (j * (columns + 1) + i) * 3;
    return new Vector3(flat[k]!, flat[k + 1]!, 0);
  };
  const loop: Vector3[] = [];
  for (let i = 0; i <= columns; i++) loop.push(point(i, 0));
  for (let j = 1; j <= rows; j++) loop.push(point(columns, j));
  for (let i = columns - 1; i >= 0; i--) loop.push(point(i, rows));
  for (let j = rows - 1; j >= 0; j--) loop.push(point(0, j));
  return loop;
};

export type CutPath = {
  readonly points: readonly Vector3[];
  /** Cumulative length at each point. */
  readonly lengths: readonly number[];
  readonly total: number;
  /** Index (into points) where each panel's outline is finished. */
  readonly panelEnds: readonly number[];
};

/** One continuous path for the shears, around every outline in turn. */
export const buildCutPath = (layout: CuttingLayout, height = 0.05): CutPath => {
  const points: Vector3[] = [];
  const panelEnds: number[] = [];
  for (const panel of layout.panels) {
    const world = panelOutline(panel.shape).map((v) => new Vector3(panel.x + v.x, height, panel.z - v.y));
    points.push(...world, world[0]!.clone());
    panelEnds.push(points.length - 1);
  }
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1]! + points[i]!.distanceTo(points[i - 1]!));
  return { points, lengths, total: lengths[lengths.length - 1]!, panelEnds };
};

/** Position along the cut path at distance `d`, and the index of the next point. */
export const sampleCutPath = (path: CutPath, d: number, out: Vector3): number => {
  const { lengths, points } = path;
  let lo = 0;
  let hi = lengths.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (lengths[m]! < d) lo = m;
    else hi = m;
  }
  const t = clamp((d - lengths[lo]!) / Math.max(1e-6, lengths[hi]! - lengths[lo]!));
  out.copy(points[lo]!).lerp(points[hi]!, t);
  return hi;
};

// ---------------------------------------------------------------------------
// Seams, pins, buttons
// ---------------------------------------------------------------------------

/** Seams in sewing order: right side, left side, waist, centre-front placket. */
export const SEAMS: readonly ((t: number) => Vector3)[] = [
  (t) => garmentPoint(0, lerp(SHOULDER_Y, 0.6, t), 0.045),
  (t) => garmentPoint(PI, lerp(SHOULDER_Y, 0.6, t), 0.045),
  (t) => garmentPoint(t * PI * 2, WAIST_Y, 0.05),
  (t) => garmentPoint(PI / 2, lerp(NECK_Y, 0.6, t), 0.05),
];

export const sampleSeam = (seam: (t: number) => Vector3, segments = 120): Vector3[] =>
  Array.from({ length: segments + 1 }, (_, i) => seam(i / segments));

export const BUTTON_HEIGHTS: readonly number[] = [5.48, 5.14, 4.8, 4.46, 4.1, 3.62, 3.14, 2.66, 2.18, 1.7, 1.22];

export type PinPlacement = { readonly position: Vector3; readonly side: 0 | 1; readonly theta: number };

export const pinPlacements = (): PinPlacement[] => {
  const pins: PinPlacement[] = [];
  ([0, PI] as const).forEach((theta, side) => {
    for (let y = 5.2; y > 0.9; y -= 0.38) {
      pins.push({ position: garmentPoint(theta, y, 0.04), side: side === 0 ? 0 : 1, theta });
    }
  });
  return pins;
};
