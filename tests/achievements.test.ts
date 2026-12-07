import { test } from "node:test";
import assert from "node:assert/strict";
import { newAchievements, noteOpen, streak } from "../lib/office/achievements.ts";

test("streak counts consecutive days back from the latest", () => {
  assert.equal(streak([]), 0);
  assert.equal(streak(["2026-12-05", "2026-12-06", "2026-12-07"]), 3);
  assert.equal(streak(["2026-12-01", "2026-12-06", "2026-12-07"]), 2);
});

test("opening the office records the day once and early / late opens", () => {
  let s = noteOpen({}, "2026-12-07", 6);
  s = noteOpen(s, "2026-12-07", 9);
  assert.deepEqual(s.days, ["2026-12-07"]);
  assert.equal(s.earlyOpen, true);
  assert.equal(s.lateOpen, false);
  assert.equal(noteOpen({}, "2026-12-07", 1).lateOpen, true);
});

test("new achievements appear once", () => {
  const s = { walks: 1, calls: 12, approvals: 3 };
  const got = newAchievements(s, []);
  assert.ok(got.includes("first-steps") && got.includes("face-time") && got.includes("open-door"));
  assert.ok(!got.includes("decider"));
  assert.deepEqual(newAchievements(s, got), []);
});
