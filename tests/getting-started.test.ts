import { test } from "node:test";
import assert from "node:assert/strict";
import { gettingStartedSteps, shouldEndDemo } from "../lib/data/getting-started.ts";

const base = { integrations: [], logoUrl: null, salesTarget: undefined, ceoExtras: 0, invited: false, cloud: true };

test("a brand-new office has every step to do", () => {
  const s = gettingStartedSteps(base);
  assert.deepEqual(s.map((x) => x.id), ["shop", "telegram", "logo", "target", "furnish", "launch", "invite"]);
  assert.ok(s.every((x) => !x.done));
});

test("steps tick themselves", () => {
  const s = gettingStartedSteps({
    ...base,
    integrations: [{ provider: "lazada", status: "connected" }, { provider: "telegram", status: "error" }],
    logoUrl: "data:image/png;base64,x",
    salesTarget: 20000,
    ceoExtras: 2,
    invited: true,
  });
  const done = Object.fromEntries(s.map((x) => [x.id, x.done]));
  assert.deepEqual(done, { shop: true, telegram: false, logo: true, target: true, furnish: true, launch: false, invite: true });
});

test("no invite step in a browser-only office", () => {
  assert.ok(!gettingStartedSteps({ ...base, cloud: false }).some((x) => x.id === "invite"));
});

test("sample data turns off once, when the first shop connects", () => {
  const shop = [{ provider: "shopee", status: "connected" }];
  assert.equal(shouldEndDemo({ demoMode: true, profile: true, alreadyAuto: false, integrations: shop }), true);
  assert.equal(shouldEndDemo({ demoMode: true, profile: true, alreadyAuto: true, integrations: shop }), false);
  assert.equal(shouldEndDemo({ demoMode: true, profile: false, alreadyAuto: false, integrations: shop }), false);
  assert.equal(shouldEndDemo({ demoMode: true, profile: true, alreadyAuto: false, integrations: [{ provider: "telegram", status: "connected" }] }), false);
});
