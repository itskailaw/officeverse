import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { access, monthKey, overLimit, stripeSigOk, PLANS } from "../lib/billing/plans.ts";

const now = Date.parse("2026-12-26T04:00:00Z");
const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString();

test("trial, then ended", () => {
  const a = access(null, daysAgo(2), now);
  assert.equal(a.state, "trial");
  assert.equal(a.daysLeft, 12);
  assert.equal(a.message, null);
  assert.match(access(null, daysAgo(12), now).message ?? "", /2 days/);
  const e = access(null, daysAgo(15), now);
  assert.equal(e.active, false);
  assert.equal(e.state, "ended");
});

test("paid, grace, cancelled, comp", () => {
  assert.equal(access({ plan: "pro", status: "active", subscriptionId: "s" }, daysAgo(90), now).plan.id, "pro");
  const g = access({ plan: "starter", status: "past_due", subscriptionId: "s" }, daysAgo(90), now);
  assert.equal(g.active, true);
  assert.equal(g.state, "grace");
  const c = access({ plan: "starter", status: "canceled", subscriptionId: "s" }, daysAgo(2), now);
  assert.equal(c.active, false, "a cancelled plan doesn't bring the trial back");
  assert.equal(access({ comp: true }, daysAgo(400), now).state, "comp");
});

test("monthly limits", () => {
  const a = access({ plan: "starter", status: "active", subscriptionId: "s" }, daysAgo(90), now);
  assert.equal(overLimit(a, { launch: 9 }, "launch"), null);
  assert.match(overLimit(a, { launch: 10 }, "launch") ?? "", /all 10 product launches.*Upgrade/);
  assert.match(overLimit(access(null, daysAgo(20), now), {}, "ai") ?? "", /trial has ended/);
  assert.equal(overLimit(access({ comp: true }, daysAgo(1), now), { ai: 1e6 }, "ai"), null);
  assert.ok(PLANS.pro.limits.ai > PLANS.starter.limits.ai);
  assert.equal(monthKey(Date.parse("2026-11-30T17:00:00Z")), "2026-12", "Malaysia time");
});

test("Stripe signature", () => {
  const secret = "whsec_test";
  const h = (d: string) => createHmac("sha256", secret).update(d).digest("hex");
  const body = '{"id":"evt_1"}';
  const t = Math.floor(now / 1000);
  const sig = `t=${t},v1=${h(`${t}.${body}`)}`;
  assert.equal(stripeSigOk(sig, body, h, now), true);
  assert.equal(stripeSigOk(sig, body + " ", h, now), false);
  assert.equal(stripeSigOk(sig, body, h, now + 10 * 60000), false, "too old");
  assert.equal(stripeSigOk(null, body, h, now), false);
});
