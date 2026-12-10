/**
 * Rebuilds the atelier's 3D props from their Sketchfab originals:
 *   1. downloads the GLBs (needs SKETCHFAB_TOKEN, your own API token) into .cache/sketchfab,
 *   2. simplifies them, compresses textures to WebP and meshes with meshopt into public/atelier/models,
 *   3. fits the scanned dress form to the pattern's units and measures its body into lib/form-profile.json,
 *      which drives the garment pattern (lib/garment-geometry.ts) and the cloth bake (scripts/bake-cloth.ts).
 * Run: SKETCHFAB_TOKEN=… node scripts/prepare-models.mjs   (then re-run the cloth bake)
 * Credits for every model are in lib/assets.ts (MODEL_CREDITS) and the site footer.
 */
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, dequantize, flatten, join, meshopt, prune, quantize, resample, simplify, textureCompress, transformMesh, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, ".cache/sketchfab");
const OUT = path.join(ROOT, "public/atelier/models");
const PROFILE = path.join(ROOT, "lib/form-profile.json");
const SOURCES = {
  shears: "2318ed5e22a2420a9ddaa914333f8fbf",
  "form-steren": "207e304288ea459c8dace6870928a1ea",
  "form-slag": "8093eb3b15dd4d7b917823017825c56d",
  "machine-old": "b4cc8c9b0e07495bb710c842b35ec600",
};

const download = async () => {
  fs.mkdirSync(RAW, { recursive: true });
  for (const [name, uid] of Object.entries(SOURCES)) {
    const file = path.join(RAW, `${name}.glb`);
    if (fs.existsSync(file)) continue;
    const token = process.env.SKETCHFAB_TOKEN;
    if (!token) throw new Error(`${file} is missing: set SKETCHFAB_TOKEN to download it`);
    const links = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers: { Authorization: `Token ${token}` } });
    if (!links.ok) throw new Error(`Sketchfab refused ${name}: HTTP ${links.status}`);
    const { glb } = await links.json();
    const model = await fetch(glb.url);
    fs.writeFileSync(file, Buffer.from(await model.arrayBuffer()));
    console.log("downloaded", name);
  }
};

await download();
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
fs.mkdirSync(OUT, { recursive: true });

const finish = async (doc, name, texSize) => {
  await doc.transform(
    dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [texSize, texSize], quality: 82 }),
    meshopt({ encoder: MeshoptEncoder, level: "high" }),
  );
  const file = `${OUT}/${name}.glb`;
  await io.write(file, doc);
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute("POSITION").getCount()) / 3;
  console.log(name, (fs.statSync(file).size / 1e6).toFixed(2), "MB", Math.round(tris), "tris");
};

/** Drops every triangle with a vertex for which keep(position) is false. */
const clip = (doc, keep) => {
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION"); const idx = prim.getIndices(); const kept = [];
    const v = [0, 0, 0];
    for (let i = 0; i < idx.getCount(); i += 3) {
      let ok = true;
      for (let k = 0; k < 3; k++) { pos.getElement(idx.getScalar(i + k), v); if (!keep(v)) ok = false; }
      if (ok) kept.push(idx.getScalar(i), idx.getScalar(i + 1), idx.getScalar(i + 2));
    }
    idx.setArray(new Uint32Array(kept));
  }
};

// Shears: keep the open/close animation, halve the mesh.
{
  const doc = await io.read(`${RAW}/shears.glb`);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.4, error: 0.0008 }), resample());
  await finish(doc, "shears", 1024);
}
// Scanned dress form: vertex-coloured photoscan, 706k triangles.
{
  const doc = await io.read(`${RAW}/form-steren.glb`);
  await doc.transform(flatten());
  // Into atelier units: centred on the waist slice, front turned to +z, scaled so the waist
  // sits at y = 4.35 and the waist-to-shoulder length matches the pattern (2.4 units per scan unit).
  const [cx, waistY, cz, k] = [0.672, 529.156, 1253.1265, 2.4];
  const kh = k * 1.12; // one size up, horizontally only
  const placed = doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n, n.getWorldMatrix()]);
  for (const [node, w] of placed) {
    const mesh = node.getMesh();
    // fit = T(0, 4.35, 0) · S(k) · Ry(π) · T(-c); column-major.
    const fit = [-kh, 0, 0, 0, 0, k, 0, 0, 0, 0, -kh, 0, kh * cx, 4.35 - k * waistY, kh * cz, 1];
    const m = new Array(16).fill(0);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) m[c * 4 + r] += fit[i * 4 + r] * w[c * 4 + i];
    transformMesh(mesh, m);
  }
  for (const node of doc.getRoot().listNodes()) node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  await doc.transform(join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.13, error: 0.0004 }));
  await doc.transform(quantize({ quantizeColor: 8 }));
  await finish(doc, "dress-form", 1024);
}
// Stand only: the pole and oak base under the CG torso.
{
  const doc = await io.read(`${RAW}/form-slag.glb`);
  const cut = 0.13; // just the oak base
  clip(doc, (p) => p[1] < cut);
  await finish(doc, "form-stand", 512);
}
// Treadle sewing machine, without the draped cloth.
{
  const doc = await io.read(`${RAW}/machine-old.glb`);
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) if (prim.getMaterial()?.getName() === "Cloth") prim.dispose();
  await doc.transform(prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.0006 }));
  // Name the moving parts so the page can animate them (matched by their bounds, in metres).
  const near = (a, b) => Math.abs(a - b) < 0.006;
  const parts = {
    needleBar: (lo, hi) => near(lo[0], -0.008) && near(hi[0], 0.002) && near(lo[1], 0.967) && near(hi[1], 1.223),
    presserBar: (lo, hi) => near(lo[0], -0.012) && near(hi[0], 0.016) && near(lo[1], 0.965) && near(hi[1], 1.238),
    handwheel: (lo, hi) => near(lo[2], 0.229) && near(hi[2], 0.349) && near(hi[1], 1.305),
    driveWheel: (lo, hi) => near(lo[1], 0.305) && near(hi[1], 0.8) && near(lo[2], 0.263),
  };
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue;
    const { min, max } = getBounds(node);
    for (const [name, test] of Object.entries(parts)) if (test(min, max)) { node.setName(name); console.log("named", name); }
  }
  await finish(doc, "sewing-machine", 1024);
}

// --- body profile of the fitted form -------------------------------------------------
{
  const doc = await io.read(`${OUT}/dress-form.glb`);
  await doc.transform(dequantize());
  const pts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION"); const v = [0, 0, 0];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        pts.push(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]);
      }
    }
  }
  const Y0 = 2.95, Y1 = 6.03, DY = 0.04, PHI = 120, ROWS = Math.round((Y1 - Y0) / DY) + 1;
  const radius = new Float32Array(ROWS * PHI);
  for (let i = 0; i < pts.length; i += 3) {
    const [x, y, z] = [pts[i], pts[i + 1], pts[i + 2]];
    const r = Math.hypot(x, z), phi = Math.atan2(z, x);
    const b = Math.floor(((phi + Math.PI) / (2 * Math.PI)) * PHI) % PHI;
    const row = (y - Y0) / DY;
    for (let j = Math.ceil(row - 0.6); j <= Math.floor(row + 0.6); j++) {
      if (j < 0 || j >= ROWS) continue;
      radius[j * PHI + b] = Math.max(radius[j * PHI + b], r);
    }
  }
  // Fill empty bins from neighbours, then smooth lightly around each ring to drop scan noise.
  for (let j = 0; j < ROWS; j++) {
    const ring = radius.subarray(j * PHI, (j + 1) * PHI);
    for (let pass = 0; pass < PHI && ring.some((v) => v === 0); pass++)
      for (let b = 0; b < PHI; b++) if (!ring[b]) ring[b] = Math.max(ring[(b + 1) % PHI], ring[(b + PHI - 1) % PHI]);
    const copy = Float32Array.from(ring);
    for (let b = 0; b < PHI; b++) ring[b] = (copy[(b + PHI - 1) % PHI] + 2 * copy[b] + copy[(b + 1) % PHI]) / 4;
  }
  const at = (y, phi) => {
    const j = Math.min(ROWS - 1, Math.max(0, Math.round((y - Y0) / DY)));
    const b = Math.floor(((phi + Math.PI) / (2 * Math.PI)) * PHI) % PHI;
    return radius[j * PHI + b];
  };
  fs.writeFileSync(PROFILE, JSON.stringify({ y0: Y0, dy: DY, rows: ROWS, phiSteps: PHI, radius: Array.from(radius, (v) => Math.round(v * 1000) / 1000) }));
  const ys = [2.95, 3.1, 3.4, 3.8, 4.2, 4.35, 4.65, 4.95, 5.15, 5.34, 5.46, 5.54, 5.6, 5.95];
  for (const y of ys) {
    const hw = (at(y, 0) + at(y, Math.PI - 1e-6)) / 2, back = at(y, -Math.PI / 2), front = at(y, Math.PI / 2);
    console.log(`  body at y ${y}: half-width ${hw.toFixed(2)}, back ${back.toFixed(2)}, front − back ${(front - back).toFixed(2)}`);
  }
}
