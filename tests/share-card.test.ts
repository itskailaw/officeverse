import { test } from "node:test";
import assert from "node:assert/strict";
import { shareCardHeadline, shareCardStats } from "../lib/office/share-card.ts";

test("shows up to three stats, with the goal as a percentage", () => {
  const s = shareCardStats({ salesToday: 5284, ordersToday: 123, mtd: 61906, target: 80000, parcelsShipped: 40 });
  assert.deepEqual(s.map((x) => x.label), ["Sales today", "Orders today", "Monthly goal"]);
  assert.equal(s[2].value, "77%");
});

test("private cards hide RM amounts", () => {
  const s = shareCardStats({ salesToday: 5284, ordersToday: 123, mtd: 61906, private: true, parcelsShipped: 40 });
  assert.ok(s.every((x) => !x.value.startsWith("RM")));
  assert.deepEqual(s.map((x) => x.label), ["Orders today", "Parcels out"]);
});

test("headline celebrates a hit goal or a busy day", () => {
  assert.match(shareCardHeadline({ mtd: 90000, target: 80000 }), /goal/);
  assert.match(shareCardHeadline({ ordersToday: 150 }), /Busy/);
  assert.equal(shareCardHeadline({}), "A day at the office");
});
