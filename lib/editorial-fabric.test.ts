import assert from "node:assert/strict";
import { test } from "node:test";
import { fabricPoseAt, fabricVertex, HERO_CUTS, heroLookAt, heroRevealAt } from "./editorial-fabric.ts";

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
