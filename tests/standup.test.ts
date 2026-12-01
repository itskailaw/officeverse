import { test } from "node:test";
import assert from "node:assert/strict";
import { pickVisit, standupLines, visitReasons } from "../lib/office/standup.ts";

const all = ["emp-ops", "emp-orders", "emp-inv", "emp-cs", "emp-ads", "emp-fin", "emp-pc", "emp-gd"];

test("stand-up: role lines from the figures, in order, only for people present", () => {
  const lines = standupLines(
    {
      sales: { todayOrders: 12, todayRevenue: 640, yesterdayOrders: 20, yesterdayRevenue: 1000 },
      pack: { total: 7, toProcess: 2, urgent: 3 },
      lowStock: 0,
      tasks: { "emp-gd": ["Raya banner"], "emp-zz": ["ghost task"] },
    },
    all,
  );
  assert.deepEqual(
    lines.map((l) => l.id),
    ["emp-ops", "emp-orders", "emp-inv", "emp-gd"],
  );
  assert.match(lines[0].text, /12 orders so far today, RM 640/);
  assert.match(lines[1].text, /7 parcels to ship, 3 must go out today/);
  assert.match(lines[2].text, /healthy/);
  assert.match(lines[3].text, /Raya banner/);
});

test("stand-up: nothing to ship, singular wording, max speakers", () => {
  const lines = standupLines({ pack: { total: 0, toProcess: 0, urgent: 0 }, lowStock: 1, returnsOpen: 0, cancelledToday: 0 }, all, 2);
  assert.equal(lines.length, 2);
  assert.match(lines[0].text, /All parcels are out/);
  assert.match(lines[1].text, /1 item running low/);
});

test("visits: urgent first, only staff present, rate-limited", () => {
  const reasons = visitReasons({ pack: { total: 5, toProcess: 1, urgent: 2 }, lowStock: 3, approvals: { "emp-cs": ["Refund RM 40"], "emp-away": ["x"] } }, all);
  assert.deepEqual(
    reasons.map((r) => r.id),
    ["emp-orders", "emp-cs", "emp-inv"],
  );
  const now = 1_000_000_000;
  assert.equal(pickVisit(reasons, { at: 0, keys: {} }, now)?.id, "emp-orders");
  // too soon after the last visit
  assert.equal(pickVisit(reasons, { at: now - 60_000, keys: {} }, now), null);
  // urgent already reported within the hour → next reason
  assert.equal(pickVisit(reasons, { at: now - 11 * 60_000, keys: { [reasons[0].key]: now - 11 * 60_000 } }, now)?.id, "emp-cs");
});

test("stand-up only starts within 3 hours of the set time", async () => {
  const { inStandupWindow } = await import("../lib/office/standup.ts");
  assert.equal(inStandupWindow("09:29"), false);
  assert.equal(inStandupWindow("09:30"), true);
  assert.equal(inStandupWindow("12:29"), true);
  assert.equal(inStandupWindow("12:30"), false);
  assert.equal(inStandupWindow("17:00"), false);
  assert.equal(inStandupWindow("14:10", "14:00"), true);
});
