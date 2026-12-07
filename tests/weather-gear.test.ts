import { test } from "node:test";
import assert from "node:assert/strict";
import { isOutdoors, needsUmbrella, wearsCardigan } from "../lib/office/weather-gear.ts";

test("atrium, garden and outside the building count as outdoors", () => {
  assert.equal(isOutdoors(25, 13), true); // atrium
  assert.equal(isOutdoors(20, 27), true); // garden
  assert.equal(isOutdoors(-3, 10), true); // outside
  assert.equal(isOutdoors(16, 4), false); // WGS office
});

test("umbrella only in the rain, outdoors, and not while sitting", () => {
  assert.equal(needsUmbrella(true, 25, 13), true);
  assert.equal(needsUmbrella(false, 25, 13), false);
  assert.equal(needsUmbrella(true, 16, 4), false);
  assert.equal(needsUmbrella(true, 25, 13, true), false);
});

test("cardigans on cool or rainy days", () => {
  assert.equal(wearsCardigan(null), false);
  assert.equal(wearsCardigan({ temp: 31, raining: false }), false);
  assert.equal(wearsCardigan({ temp: 23, raining: false }), true);
  assert.equal(wearsCardigan({ temp: 30, raining: true }), true);
});
