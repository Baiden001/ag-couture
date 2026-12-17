import assert from "node:assert/strict";
import { test } from "node:test";
import { advanceFabricSpring, fabricPoseAt, fabricVertex, HERO_CUTS, heroLookAt, heroRevealAt, heroMaskAt, CLOTH_COLUMNS, CLOTH_ROWS, writeFabricMesh } from "./editorial-fabric.ts";

test("editorial cuts are bounded and can be scrubbed in either direction", () => {
  for (let i = 1; i <= 2; i++) {
    const [start, end] = HERO_CUTS[i - 1]!;
    assert.equal(heroRevealAt(start, i), 0);
    assert.equal(heroRevealAt(end, i), 1);
    assert.ok(Math.abs(heroRevealAt((start + end) / 2, i) - 0.5) < 0.000001);
    assert.equal(heroLookAt(end), i);
  }
  assert.equal(heroLookAt(0), 0);
  assert.equal(heroLookAt(1), 2);
});

test("fabric travels along the same reveal edge without hiding the final look", () => {
  for (const [start, end] of HERO_CUTS) {
    const mid = (start + end) / 2;
    assert.ok(fabricPoseAt(start).x < 0);
    assert.ok(Math.abs(fabricPoseAt(mid).x) < 0.000001);
    assert.ok(fabricPoseAt(end).x > 0);
    assert.equal(fabricPoseAt(mid).opacity, 1);
  }
  assert.equal(fabricPoseAt(1).opacity, 0);
});

test("cloth geometry remains finite and continuous during the billow", () => {
  for (const t of [0, 1, 5, 30]) {
    for (let u = 0; u <= 1; u += 0.025) {
      for (let v = 0; v <= 1; v += 0.025) {
        const a = fabricVertex(u, v, t);
        const b = fabricVertex(Math.min(1, u + 0.001), v, t);
        assert.ok(a.every(Number.isFinite));
        assert.ok(Math.hypot(...a.map((x, i) => x - b[i]!)) < 0.02);
      }
    }
  }
});

test("the macro sweep approaches the lens in the incoming garment's actual print", () => {
  for (let i = 0; i < HERO_CUTS.length; i++) {
    const [start, end] = HERO_CUTS[i]!;
    const pose = fabricPoseAt((start + end) / 2);
    assert.equal(pose.textile, i === 0 ? "ember" : "oyoe");
    assert.ok(pose.z > .6 && pose.macro > .99 && pose.scale > 1.3);
    assert.equal(heroMaskAt(start, i + 1), "inset(0 100% 0 0)");
    assert.equal(heroMaskAt(end, i + 1), "inset(0)");
    assert.ok(heroMaskAt((start + end) / 2, i + 1).startsWith("polygon"));
  }
  assert.equal(fabricPoseAt(0).textile, "patchwork");
  assert.ok(fabricPoseAt(0).y < -.5);
});

test("woven folds conserve the width of the cloth as momentum varies", () => {
  for (const time of [0, 3, 12]) for (const momentum of [-1, 0, 1]) {
    const positions = new Float32Array((CLOTH_COLUMNS + 1) * (CLOTH_ROWS + 1) * 3);
    writeFabricMesh(positions, time, momentum);
    assert.ok(positions.every(Number.isFinite));
    for (const i of [0, 20, 42, 63, CLOTH_COLUMNS]) {
      let length = 0;
      for (let j = 1; j <= CLOTH_ROWS; j++) {
        const a = ((j - 1) * (CLOTH_COLUMNS + 1) + i) * 3;
        const b = (j * (CLOTH_COLUMNS + 1) + i) * 3;
        length += Math.hypot(positions[b]! - positions[a]!, positions[b + 1]! - positions[a + 1]!, positions[b + 2]! - positions[a + 2]!);
      }
      assert.ok(length > .64 && length < .73, `width ${length}`);
    }
  }
});

test("the inertial response is bounded, follows input and settles when released", () => {
  let state = { displacement: 0, velocity: 0 };
  for (let i = 0; i < 180; i++) {
    state = advanceFabricSpring(state, 1, 1/60);
    assert.ok(Math.abs(state.displacement) < 1.13);
  }
  assert.ok(state.displacement > .98);
  for (let i = 0; i < 180; i++) state = advanceFabricSpring(state, 0, 1/60);
  assert.ok(Math.abs(state.displacement) < .001);
  assert.ok(Math.abs(state.velocity) < .001);
});
