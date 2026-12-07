import { test } from "node:test";
import assert from "node:assert/strict";
import { nextTab, wallPanel, WALL_TABS } from "../lib/office/wall-screen.ts";

const f = { days: [1, 2, 3], today: 5284, orders: 123, mtd: 61906, target: 80000, toShip: 7, urgent: 3, adsBalance: 24, adsToday: 55, working: 9, staff: 14, approvals: 2 };

test("tabs cycle and wrap", () => {
  assert.equal(nextTab("sales"), "orders");
  assert.equal(nextTab(WALL_TABS[WALL_TABS.length - 1]), "sales");
});

test("each page shows its headline", () => {
  assert.equal(wallPanel("sales", f).big, "RM 5,284");
  assert.deepEqual(wallPanel("sales", f).rows[1], ["Monthly goal", "77%"]);
  assert.equal(wallPanel("orders", f).tone, "bad");
  assert.equal(wallPanel("ads", f).sub, "top up soon");
  assert.equal(wallPanel("team", f).big, "9/14");
});

test("missing ads data is shown plainly", () => {
  assert.equal(wallPanel("ads", { ...f, adsBalance: null, adsToday: null }).big, "—");
});
