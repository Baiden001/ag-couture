import assert from "node:assert/strict";
import { test } from "node:test";
import { wrapLook, swipeLook } from "./lookbook-navigation.ts";

test("lookbook navigation wraps at both ends", () => {
  assert.equal(wrapLook(-1, 12), 11);
  assert.equal(wrapLook(12, 12), 0);
  assert.equal(wrapLook(6, 12), 6);
  assert.equal(wrapLook(-13, 12), 11);
  assert.equal(wrapLook(1, 0), 0);
});

test("horizontal swipes turn pages without intercepting vertical movement", () => {
  assert.equal(swipeLook(-80, 10), 1);
  assert.equal(swipeLook(80, 10), -1);
  assert.equal(swipeLook(25, 0), 0);
  assert.equal(swipeLook(70, 75), 0);
});
