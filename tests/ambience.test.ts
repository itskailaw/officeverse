import { test } from "node:test";
import assert from "node:assert/strict";
import { ambienceMix } from "../lib/audio/ambience.ts";

test("busy daytime office: murmur, typing and birds; no rain or crickets", () => {
  const m = ambienceMix({ busy: 1, raining: false, night: false, close: true });
  assert.equal(m.murmur, 0.5);
  assert.equal(m.keys, 1);
  assert.equal(m.birds, 0.8);
  assert.equal(m.rain, 0);
  assert.equal(m.crickets, 0);
});

test("rainy night: rain on, birds and crickets quiet, typing softer", () => {
  const m = ambienceMix({ busy: 0.5, raining: true, night: true, close: false });
  assert.equal(m.rain, 0.55);
  assert.equal(m.birds, 0);
  assert.equal(m.crickets, 0);
  assert.ok(m.keys < 0.2);
});

test("empty office is quiet indoors", () => {
  const m = ambienceMix({ busy: 0, raining: false, night: true, close: true });
  assert.equal(m.murmur, 0);
  assert.equal(m.keys, 0);
  assert.equal(m.crickets, 0.7);
});
