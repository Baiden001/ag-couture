/**
 * Pure geometry for the dress form and the Dara dress: body and garment
 * profiles, the panel builder (flat pattern shape + wrapped shape) and the
 * cutting layout. No rendering here, so it can be tested in Node.
 *
 * Units: one unit ≈ 27 cm (UNITS_PER_METRE). The form stands on the floor at the origin; the
 * waist is at y = 4.35. The cutting table sits to the left (x ≈ −7.2).
 */
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { clamp, lerp, segment } from "./easing.ts";
import formProfile from "./form-profile.json" with { type: "json" };

const PI = Math.PI;

/**
 * The dress form's body, measured from the photoscanned mannequin (see scripts/prepare-models.mjs):
 * the distance from the stand's axis to the surface, r(φ, y), in rows from the hip line to the
 * top of the neck. φ follows atan2(z, x), so φ = π/2 is centre front.
 */
const FORM: { readonly y0: number; readonly dy: number; readonly rows: number; readonly phiSteps: number; readonly radius: readonly number[] } =
  formProfile;

/** Bilinear lookup in the measured body table; y is clamped to the scanned range. */
export const formRadius = (phi: number, y: number): number => {
  const fy = clamp((y - FORM.y0) / FORM.dy, 0, FORM.rows - 1.0001);
  const turns = phi / (2 * PI) + 0.5;
  const fp = (turns - Math.floor(turns)) * FORM.phiSteps;
  const row = Math.floor(fy);
  const col = Math.floor(fp);
  const ty = fy - row;
  const tp = fp - col;
  const at = (j: number, i: number): number => FORM.radius[j * FORM.phiSteps + (i % FORM.phiSteps)] ?? 0;
  const lower = lerp(at(row, col), at(row, col + 1), tp);
  const upper = lerp(at(row + 1, col), at(row + 1, col + 1), tp);
  return lerp(lower, upper, ty);
};

/** Top of the scanned form (the neck plate); the stand's pole continues below FORM_BOTTOM. */
export const FORM_BOTTOM = FORM.y0;
export const FORM_TOP = FORM.y0 + (FORM.rows - 1) * FORM.dy;

/**
 * Dara's button-through, floor-length silhouette, traced proportionally from the
 * patchwork campaign portrait. These are the finished cloth's half-widths and
 * depths, not the bare form: room for the bust, a softly shaped waist, and a
 * gently opening column skirt rather than a skin-tight tube.
 */
const DARA_PROFILE: readonly (readonly [number, number, number])[] = [
  [5.65, 0.48, 0.43],
  [5.53, 0.68, 0.48],
  [5.42, 0.78, 0.52],
  [5.25, 0.80, 0.57],
  [5.04, 0.75, 0.64],
  [4.85, 0.71, 0.64],
  [4.60, 0.63, 0.57],
  [4.35, 0.63, 0.54],
  [4.13, 0.67, 0.58],
  [3.86, 0.76, 0.68],
  [3.55, 0.88, 0.74],
  [3.25, 0.90, 0.75],
  [2.60, 0.92, 0.74],
  [1.75, 0.95, 0.73],
  [0.85, 1.01, 0.77],
  [0.43, 1.04, 0.80],
];

export const WAIST_Y = 4.35;
export const BUST_Y = 4.95;
export const HEM_Y = 0.43;
export const NECK_Y = 5.65;
export const SHOULDER_Y = 5.42;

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

/** A point on the scanned body surface (θ = π/2 is centre front), pushed out by offset. */
export const torsoPoint = (theta: number, y: number, offset = 0): Vector3 => {
  const r = formRadius(theta, y) + offset;
  return new Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
};

/**
 * Smooth interpolation of a profile without overshooting its neighbouring
 * measurements. A softly fitted silhouette must not have hard horizontal bands.
 */
const smoothProfile = (profile: readonly (readonly [number, number, number])[], value: number): [number, number] => {
  const y = clamp(value, profile[profile.length - 1]![0], profile[0]![0]);
  let i = 0;
  while (i < profile.length - 2 && y < profile[i + 1]![0]) i++;
  const a = profile[i]!, b = profile[i + 1]!;
  const before = profile[Math.max(0, i - 1)]!, after = profile[Math.min(profile.length - 1, i + 2)]!;
  const t = clamp((y - a[0]) / (b[0] - a[0]));
  const sample = (k: 1 | 2): number => {
    const dt = b[0] - a[0];
    const ma = (b[k] - before[k]) / (b[0] - before[0]) * dt;
    const mb = (after[k] - a[k]) / (after[0] - a[0]) * dt;
    const result = (2*t**3 - 3*t*t + 1)*a[k] + (t**3 - 2*t*t + t)*ma
      + (-2*t**3 + 3*t*t)*b[k] + (t**3 - t*t)*mb;
    return Math.max(Math.min(a[k], b[k]), Math.min(Math.max(a[k], b[k]), result));
  };
  return [sample(1), sample(2)];
};

/** Smooth maximum keeps the dress clear of the measured mannequin without faceted clipping. */
const softMax = (a: number, b: number, k = 0.08): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

/**
 * The same continuous cloth surface runs through bodice, waist and skirt.
 * Vertical folds vary in depth; the centre-front lies smooth for the placket.
 * At the neck the dress follows the actual form instead of exposing its shoulder.
 */
export const garmentPoint = (theta: number, y: number, offset = 0.035): Vector3 => {
  const [width, depth] = smoothProfile(DARA_PROFILE, y);
  const c = Math.cos(theta), s = Math.sin(theta);
  const ellipse = 1 / Math.hypot(c / width, s / depth);
  const skirt = segment(WAIST_Y - y, 0, 3.4);
  const front = Math.pow(Math.max(0, s), 14);
  const fold = (1 - front) * (
    skirt * (0.067 * Math.sin(theta * 7 + y * 0.58) + 0.026 * Math.sin(theta * 13 - y * 0.85))
    + (1 - skirt) * 0.017 * Math.sin(theta * 5 + y * 3.2)
  );
  let r = ellipse + fold + offset;
  if (y >= FORM_BOTTOM) {
    // Symmetrical tailoring takes up slack around the asymmetrical scanned body.
    const mirrored = formRadius(PI - theta, y);
    const scanned = Math.max(formRadius(theta, y), mirrored);
    r = softMax(r, scanned + Math.max(0.025, offset));
  }
  return new Vector3(c * r, y, s * r);
};

/** Retained for callers that need a point on the skirt. */
export const skirtPoint = (theta: number, y: number, offset = 0): Vector3 => garmentPoint(theta, y, offset);

/** Sleeve contour: inset cap, round shoulder, full balloon, then a narrow gathered cuff. */
const SLEEVE_PROFILE: readonly (readonly [number, number, number])[] = [
  [1.00, 0.143, 0.125],
  [0.96, 0.145, 0.127],
  [0.91, 0.151, 0.132],
  [0.87, 0.207, 0.182],
  [0.79, 0.283, 0.239],
  [0.66, 0.299, 0.248],
  [0.50, 0.276, 0.234],
  [0.32, 0.255, 0.220],
  [0.16, 0.243, 0.207],
  [0.07, 0.169, 0.147],
  [0.00, 0.022, 0.022],
];

export const sleeveRadius = (t: number, phi: number): number => {
  const [width, depth] = smoothProfile(SLEEVE_PROFILE, t);
  const base = 1 / Math.hypot(Math.cos(phi) / width, Math.sin(phi) / depth);
  // The gathered section is wider just above the cuff, not a rigid straight pipe.
  const gathered = segment(t, 0.62, 0.88) * (1 - segment(t, 0.91, 0.98));
  const folds = 0.016 * gathered * Math.sin(12 * phi + t * 4) + 0.010 * Math.sin(phi * 5 - t * 6) * Math.sin(PI * t);
  return base + folds;
};

const sleeveAxis = (side: 1 | -1, t: number): Vector3 => {
  const x = 0.64 + 0.60 * Math.sin(t * PI / 2) - 0.065 * t * t;
  return new Vector3(side * x, lerp(5.48, 3.45, t), lerp(-0.035, 0.11, t));
};

export const sleevePoint = (side: 1 | -1, phi: number, t: number): Vector3 => {
  const axis = sleeveAxis(side, t);
  // The top is inset under the shoulder of the bodice, closing the attachment.
  const tangent = sleeveAxis(side, Math.min(1, t + 0.001)).sub(sleeveAxis(side, Math.max(0, t - 0.001))).normalize();
  const n1 = tangent.clone().cross(new Vector3(0, 0, 1)).normalize();
  const n2 = n1.clone().cross(tangent).normalize();
  const r = sleeveRadius(t, phi);
  return axis.add(n1.multiplyScalar(Math.cos(phi) * r)).add(n2.multiplyScalar(Math.sin(phi) * r));
};

/** Low stand collar: its lower edge shares the upper bodice ring, no bare gap. */
export const collarPoint = (u: number, v: number): Vector3 => {
  const theta = u * PI * 2;
  const y = lerp(NECK_Y + 0.115, NECK_Y, v);
  const bottom = garmentPoint(theta, NECK_Y);
  const shrink = lerp(0.68, 1, v);
  const c = Math.cos(theta), s = Math.sin(theta);
  const radius = Math.max(Math.hypot(bottom.x, bottom.z) * shrink, formRadius(theta, y) + 0.04);
  return new Vector3(c * radius, y, s * radius);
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
    columns: 24,
    rows: 22,
    isSleeve: false,
  },
  {
    id: "bodiceFrontLeft",
    label: "front bodice",
    surface: (u, v) => garmentPoint(lerp(PI / 2, PI, u), lerp(NECK_Y, WAIST_Y, v)),
    columns: 24,
    rows: 22,
    isSleeve: false,
  },
  {
    id: "bodiceBack",
    label: "back bodice",
    surface: (u, v) => garmentPoint(lerp(PI, 2 * PI, u), lerp(NECK_Y, WAIST_Y, v)),
    columns: 48,
    rows: 22,
    isSleeve: false,
  },
  {
    id: "skirtFrontRight",
    label: "skirt front",
    surface: (u, v) => garmentPoint(lerp(0, PI / 2, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 24,
    rows: 44,
    isSleeve: false,
  },
  {
    id: "skirtFrontLeft",
    label: "skirt front",
    surface: (u, v) => garmentPoint(lerp(PI / 2, PI, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 24,
    rows: 44,
    isSleeve: false,
  },
  {
    id: "skirtBack",
    label: "skirt back",
    surface: (u, v) => garmentPoint(lerp(PI, 2 * PI, u), lerp(WAIST_Y, HEM_Y, v)),
    columns: 48,
    rows: 44,
    isSleeve: false,
  },
  {
    id: "sleeveRight",
    label: "sleeve",
    surface: (u, v) => sleevePoint(1, u * PI * 2, v),
    columns: 36,
    rows: 40,
    isSleeve: true,
  },
  {
    id: "sleeveLeft",
    label: "sleeve",
    surface: (u, v) => sleevePoint(-1, u * PI * 2 + PI, v),
    columns: 36,
    rows: 40,
    isSleeve: true,
  },
  { id: "collar", label: "", surface: collarPoint, columns: 96, rows: 5, isSleeve: false },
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

/** World units in one metre: the dress form (≈1.65 m) is ≈6 units tall. */
export const UNITS_PER_METRE = 3.7;
export const TABLE_X = -7.2;
/** Height of the cutting-table top (≈0.92 m, a standard cutting table). The form stands on the floor at y = 0. */
export const TABLE_TOP = 0.92 * UNITS_PER_METRE;
/** Repeats of the fabric print per world unit (the Dara print repeats every 60 cm). */
export const PRINT_TILE = 1 / (0.6 * UNITS_PER_METRE);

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
// Pins, buttons
// ---------------------------------------------------------------------------

export const BUTTON_HEIGHTS: readonly number[] = [5.66, 5.30, 4.92, 4.52, 4.12, 3.72, 3.32, 2.92, 2.52, 2.12, 1.72, 1.32, 0.92, 0.58];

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
