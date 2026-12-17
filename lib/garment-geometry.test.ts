import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  BUTTON_HEIGHTS,
  PANEL_DEFINITIONS,
  WAIST_Y,
  NECK_Y,
  buildCutPath,
  garmentPoint,
  layoutPanels,
  sampleProfile,
  torsoPoint,
} from "./garment-geometry.ts";

test("profile sampling interpolates and clamps", () => {
  const table = [[0, 1], [1, 3]];
  assert.deepEqual(sampleProfile(table, 0.5), [2]);
  assert.deepEqual(sampleProfile(table, -1), [1]);
  assert.deepEqual(sampleProfile(table, 5), [3]);
});

test("waist is narrower than bust and hips", () => {
  const width = (y: number) => torsoPoint(0, y).x;
  assert.ok(width(WAIST_Y) < width(4.95));
  assert.ok(width(WAIST_Y) < width(3.4));
});

test("garment sits outside the form", () => {
  for (const y of [5.0, 4.5]) assert.ok(garmentPoint(0, y).x > torsoPoint(0, y).x);
});

test("layout packs all nine panels without overlap", () => {
  const layout = layoutPanels();
  assert.equal(layout.panels.length, PANEL_DEFINITIONS.length);
  const boxes = layout.panels.map((p) => ({
    x0: p.x + p.bounds.cx - p.bounds.width / 2,
    x1: p.x + p.bounds.cx + p.bounds.width / 2,
    z0: p.z - p.bounds.cy - p.bounds.height / 2,
    z1: p.z - p.bounds.cy + p.bounds.height / 2,
  }));
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      const overlap = a.x0 < b.x1 - 1e-3 && b.x0 < a.x1 - 1e-3 && a.z0 < b.z1 - 1e-3 && b.z0 < a.z1 - 1e-3;
      assert.equal(overlap, false);
    }),
  );
});

test("cut path closes every outline in order", () => {
  const path = buildCutPath(layoutPanels());
  assert.equal(path.panelEnds.length, 9);
  assert.ok(path.total > 0);
  for (let i = 1; i < path.panelEnds.length; i++) assert.ok(path.panelEnds[i]! > path.panelEnds[i - 1]!);
});

test("buttons run down the placket", () => {
  for (let i = 1; i < BUTTON_HEIGHTS.length; i++) assert.ok(BUTTON_HEIGHTS[i]! < BUTTON_HEIGHTS[i - 1]!);
});

test("the finished waist has no gap between bodice and skirt panels", () => {
  const layout = layoutPanels();
  for (const [bodiceIndex, skirtIndex] of [[0, 3], [1, 4], [2, 5]] as const) {
    const bodice = layout.panels[bodiceIndex]!.shape;
    const skirt = layout.panels[skirtIndex]!.shape;
    assert.equal(bodice.columns, skirt.columns);
    for (let i = 0; i <= bodice.columns; i++) {
      const a = (bodice.rows * (bodice.columns + 1) + i) * 3;
      const b = i * 3;
      assert.ok(Math.hypot(
        bodice.wrapped[a]! - skirt.wrapped[b]!,
        bodice.wrapped[a + 1]! - skirt.wrapped[b + 1]!,
        bodice.wrapped[a + 2]! - skirt.wrapped[b + 2]!,
      ) < 1e-5);
    }
  }
});

test("Dara has closed, full balloon sleeves with narrow cuffs", () => {
  for (const sleeve of PANEL_DEFINITIONS.filter((panel) => panel.isSleeve)) {
    for (let v = 0; v <= 1; v += 0.1) {
      assert.ok(sleeve.surface(0, v).distanceTo(sleeve.surface(1, v)) < 1e-5);
    }
    const diameter = (v: number) => sleeve.surface(0, v).distanceTo(sleeve.surface(0.5, v));
    assert.ok(diameter(0.67) > diameter(1) * 1.8);
    assert.ok(diameter(0) < diameter(0.67) * 0.2);
  }
});

test("the finished garment clears the mannequin and has a softly widening hem", () => {
  for (let y = 3; y <= NECK_Y; y += 0.05) {
    for (let a = 0; a < Math.PI * 2; a += 0.09) {
      assert.ok(Math.hypot(garmentPoint(a, y).x, garmentPoint(a, y).z) > Math.hypot(torsoPoint(a, y).x, torsoPoint(a, y).z));
    }
  }
  assert.ok(garmentPoint(0, 0.43).x > garmentPoint(0, WAIST_Y).x * 1.45);
});

test("the checked-in cloth bake settles into every finished panel", () => {
  const layout = layoutPanels();
  const meta = JSON.parse(readFileSync(new URL("../public/atelier/cloth.json", import.meta.url), "utf8")) as {
    frames: number; scale: number; offset: number; min: number[];
    panels: { id: string; vertexCount: number; firstFrame: number }[];
  };
  const bytes = gunzipSync(readFileSync(new URL("../public/atelier/cloth.bin", import.meta.url)));
  const length = bytes.length / 2;
  let cursor = 0;
  for (const [i, panel] of meta.panels.entries()) {
    const shape = layout.panels[i]!.shape;
    assert.equal(panel.id, layout.panels[i]!.definition.id);
    assert.equal(panel.vertexCount * 3, shape.wrapped.length);
    const held = new Int32Array(panel.vertexCount * 3);
    for (let f = panel.firstFrame; f < meta.frames; f++) {
      for (let v = 0; v < held.length; v++) {
        const delta = (bytes[cursor]! | (bytes[length + cursor]! << 8)) << 16 >> 16;
        held[v] = f === panel.firstFrame ? delta : held[v]! + delta;
        cursor++;
      }
    }
    for (let v = 0; v < held.length; v++) {
      const finished = (held[v]! + meta.offset) * meta.scale + meta.min[v % 3]!;
      assert.ok(Math.abs(finished - shape.wrapped[v]!) < 0.004, `${panel.id}, vertex ${v}`);
    }
  }
  assert.equal(cursor, length);
});
