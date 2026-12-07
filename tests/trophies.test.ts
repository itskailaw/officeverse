import { test } from "node:test";
import assert from "node:assert/strict";
import { newTrophies } from "../lib/office/trophies.ts";

test("trophies are earned once, from the live figures", () => {
  const f = { monthRevenue: 52_000, monthOrders: 510, todayRevenue: 1200, todayOrders: 30, target: 50_000 };
  const first = newTrophies(f, [], "2026-12-07");
  assert.deepEqual(first.map((t) => t.id), ["mtd-10k", "mtd-50k", "orders-500", "target"]);
  assert.equal(first[0].date, "2026-12-07");
  assert.deepEqual(newTrophies(f, first, "2026-12-08"), []);
  assert.deepEqual(newTrophies({ ...f, todayOrders: 120 }, first, "2026-12-09").map((t) => t.id), ["day-100"]);
});
