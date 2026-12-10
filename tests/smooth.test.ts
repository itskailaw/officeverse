import { test } from "node:test";
import assert from "node:assert/strict";
import { dprFor, isLite } from "../lib/office/smooth.ts";

test("dprFor stays within range and steps in quarters", () => {
  assert.equal(dprFor(1, 1, 2), 2);
  assert.equal(dprFor(0, 1, 2), 1);
  assert.equal(dprFor(0.5, 1, 2), 1.5);
  assert.equal(dprFor(0.6, 1, 2), 1.5);
  assert.equal(dprFor(-3, 1, 1.5), 1);
  assert.equal(dprFor(NaN, 1, 1.5), 1.5);
});

test("lite mode only when well below smooth", () => {
  assert.equal(isLite(1), false);
  assert.equal(isLite(0.5), false);
  assert.equal(isLite(0.3), true);
});
