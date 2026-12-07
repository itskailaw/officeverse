import { test } from "node:test";
import assert from "node:assert/strict";
import { arcPoint, cityHubs, dotsFor } from "../lib/office/city-map.ts";

test("hubs sit well outside the campus", () => {
  for (const h of cityHubs(26, 15)) assert.ok(Math.hypot(h.x - 26, h.z - 15) > 40);
});

test("arcs start and end on the ground and peak in the middle", () => {
  const a = { x: 0, z: 0 };
  const b = { x: 10, z: 0 };
  assert.deepEqual(arcPoint(a, b, 0, 8), [0, 0, 0]);
  assert.deepEqual(arcPoint(a, b, 1, 8), [10, 0, 0]);
  assert.equal(arcPoint(a, b, 0.5, 8)[1], 8);
});

test("parcel dots grow slowly with volume", () => {
  assert.equal(dotsFor(0), 0);
  assert.equal(dotsFor(1), 2);
  assert.ok(dotsFor(1000) <= 8);
});
