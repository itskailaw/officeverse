import { test } from "node:test";
import assert from "node:assert/strict";
import { clockOf, poseAt, record } from "../lib/office/replay.ts";

test("record keeps one frame per minute and starts fresh on a new day", () => {
  let r = record(null, "2026-12-07", 600, [{ id: "a", x: 1.234, z: 2 }]);
  r = record(r, "2026-12-07", 600, [{ id: "a", x: 5, z: 2 }]);
  r = record(r, "2026-12-07", 601, [{ id: "a", x: 6, z: 2 }]);
  assert.equal(r.frames.length, 2);
  assert.deepEqual(r.frames[0].p.a, [5, 2]);
  assert.equal(record(r, "2026-12-08", 1, []).frames.length, 1);
});

test("poseAt blends nearby frames and holds across long gaps", () => {
  let r = record(null, "d", 600, [{ id: "a", x: 0, z: 0 }]);
  r = record(r, "d", 602, [{ id: "a", x: 4, z: 2 }]);
  r = record(r, "d", 700, [{ id: "a", x: 40, z: 20 }]);
  assert.deepEqual(poseAt(r, 601), { a: [2, 1] });
  assert.deepEqual(poseAt(r, 650), { a: [4, 2] });
  assert.deepEqual(poseAt(r, 10), { a: [0, 0] });
});

test("clock labels", () => {
  assert.equal(clockOf(0), "12:00 am");
  assert.equal(clockOf(9 * 60 + 5), "9:05 am");
  assert.equal(clockOf(13 * 60 + 30), "1:30 pm");
});
