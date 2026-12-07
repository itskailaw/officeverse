import { test } from "node:test";
import assert from "node:assert/strict";
import { briefingSlides } from "../lib/office/briefing-show.ts";

const ctx = { ceoName: "Aisyah", date: "Monday, 7 December", weather: "29° and sunny", approvals: 2, topTasks: ["Restock list", "Ad report", "Quote for Lim"] };

test("a full morning: hello, sales, shipping, needs you, today, goodbye", () => {
  const s = briefingSlides({ sales: { todayOrders: 12, todayRevenue: 560, yesterdayOrders: 120, yesterdayRevenue: 5284 }, pack: { total: 7, toProcess: 2, urgent: 3 }, lowStock: 2 }, ctx);
  assert.deepEqual(s.map((x) => x.kicker), ["Morning briefing", "Sales", "Shipping", "Needs you", "Today", "That's all"]);
  assert.match(s[0].say, /Good morning Aisyah/);
  assert.equal(s[1].big, "RM 5,284");
  assert.equal(s[2].tone, "bad");
  assert.match(s[3].say, /2 approvals/);
});

test("no data: just hello and goodbye, and a generic greeting", () => {
  const s = briefingSlides({}, { ...ctx, ceoName: "CEO", approvals: 0, topTasks: [], weather: null });
  assert.equal(s.length, 2);
  assert.match(s[0].say, /Good morning boss/);
});
