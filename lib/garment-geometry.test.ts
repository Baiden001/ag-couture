import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BUTTON_HEIGHTS,
  PANEL_DEFINITIONS,
  WAIST_Y,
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
