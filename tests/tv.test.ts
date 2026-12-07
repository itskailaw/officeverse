import { test } from "node:test";
import assert from "node:assert/strict";
import { tvShots } from "../lib/office/tv.ts";
import { ROOMS, OFFICE_W, OFFICE_D } from "../lib/office/layout.ts";

test("TV mode mixes wide campus shots with room close-ups", () => {
  const s = tvShots(ROOMS, OFFICE_W, OFFICE_D);
  assert.ok(s.length >= 8);
  assert.equal(s[0].room, "campus");
  assert.ok(s.some((x) => x.room === "warehouse"));
  assert.ok(s.filter((x) => x.room === "campus").length >= 2);
});

test("close-ups stay inside the campus and above head height", () => {
  for (const s of tvShots(ROOMS, OFFICE_W, OFFICE_D)) {
    assert.ok(s.x >= 0 && s.x <= OFFICE_W && s.z >= 0 && s.z <= OFFICE_D);
    assert.ok(s.h >= 8);
  }
});

test("no rooms: just the wide shot", () => {
  assert.equal(tvShots([], 52, 30).length, 1);
});
