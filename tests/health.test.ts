import { test } from "node:test";
import assert from "node:assert/strict";
import { healthLine, schedulerCheck, storeChecks, transitions } from "../lib/integrations/health-rules.ts";

const now = Date.parse("2026-11-21T06:00:00Z");
const min = (m: number) => new Date(now - m * 60000).toISOString();

test("store checks: expired, stale sync, no pushes", () => {
  const base = { platform: "shopee" as const, status: "connected", lastSync: min(5), lastError: null, refreshExpires: null, lastPush: min(10), autoRun: null, lastScheduledRun: null };
  assert.deepEqual(storeChecks(base, now).map((c) => c.level), ["ok", "ok", "ok"]);
  assert.equal(storeChecks({ ...base, status: "expired" }, now)[0].level, "bad");
  assert.equal(storeChecks({ ...base, lastSync: min(90) }, now)[1].level, "warn");
  assert.equal(storeChecks({ ...base, lastSync: min(400) }, now)[1].level, "bad");
  assert.equal(storeChecks({ ...base, lastPush: null }, now)[2].level, "warn");
  assert.equal(storeChecks({ ...base, refreshExpires: new Date(now + 2 * 86400000).toISOString() }, now)[0].level, "warn");
});

test("scheduler check and alert transitions", () => {
  assert.equal(schedulerCheck(min(8), now).level, "ok");
  assert.equal(schedulerCheck(min(40), now).level, "warn");
  assert.equal(schedulerCheck(null, now).level, "bad");
  const a = schedulerCheck(null, now);
  const t1 = transitions({}, [a]);
  assert.equal(t1.broke.length, 1);
  const t2 = transitions(t1.next, [a]);
  assert.equal(t2.broke.length, 0, "no repeat alert");
  const t3 = transitions(t2.next, [schedulerCheck(min(3), now)]);
  assert.equal(t3.fixed.length, 1, "recovery announced");
});

test("an expiring login is announced once; other warnings aren't", () => {
  const base = { platform: "shopee" as const, status: "connected", lastSync: min(5), lastError: null, refreshExpires: new Date(now + 2 * 86400000).toISOString(), lastPush: min(10), autoRun: null, lastScheduledRun: null };
  const c1 = storeChecks(base, now);
  const t1 = transitions({}, c1);
  assert.deepEqual(t1.broke.map((c) => c.key), ["shopee-conn"]);
  assert.equal(transitions(t1.next, c1).broke.length, 0, "not repeated");
  // then it expires: a new, worse alert
  const t3 = transitions(t1.next, storeChecks({ ...base, status: "expired" }, now));
  assert.deepEqual(t3.broke.map((c) => c.key), ["shopee-conn"]);
  // re-connected: recovery announced
  const t4 = transitions(t3.next, storeChecks({ ...base, refreshExpires: null }, now));
  assert.deepEqual(t4.fixed.map((c) => c.key), ["shopee-conn"]);
  // a stale sync warning alone stays quiet
  assert.equal(transitions({}, storeChecks({ ...base, refreshExpires: null, lastSync: min(90) }, now)).broke.length, 0);
});

test("briefing health line", () => {
  assert.equal(healthLine([schedulerCheck(min(3), now)]), "🟢 Systems: all working.");
  assert.equal(healthLine([schedulerCheck(null, now), schedulerCheck(min(40), now)]), "🔴 Not working: 10-minute order check. 🟡 Check soon: 10-minute order check.");
});

test("customers never see server details", async () => {
  const { forCustomer } = await import("../lib/integrations/health-rules.ts");
  const out = forCustomer([
    { key: "ai", area: "Setup", label: "AI engine", level: "bad", detail: "AI_API_KEY missing", fix: "Vercel → AI_API_KEY" },
    { key: "shopee-conn", area: "Marketplaces", label: "Shopee login", level: "bad", detail: "Expired", fix: "Re-connect" },
    { key: "email", area: "Messaging", label: "Packing email", level: "warn", detail: "x", fix: "RESEND_API_KEY", platform: true },
  ]);
  assert.match(out[0].detail, /Our team/);
  assert.equal(out[0].fix, undefined);
  assert.equal(out[1].fix, "Re-connect", "their own shop: keep the fix");
  assert.equal(out[2].fix, undefined);
});
