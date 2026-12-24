import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPack, pricePlan } from "../lib/data/launch.ts";

test("the AI's pack is cleaned to the chosen platforms and limits", () => {
  const pack = cleanPack(
    {
      product: "Bamboo cutting board",
      tagline: "Chop happy",
      points: ["Antibacterial bamboo", "Juice groove", "", "Hangs on the wall"],
      badge: "new",
      hashtags: ["kitchen", "#bamboo board"],
      listings: [
        { platform: "shopee", lang: "en", title: "x".repeat(200), description: "d", keywords: ["a"] },
        { platform: "lazada", lang: "ms", title: "Papan pemotong", description: "d", keywords: [] },
      ],
      price: { suggested: "RM 39.90", low: 29, high: 59, why: "mid-range", competitors: [{ name: "Shop A", price: 35 }] },
    },
    ["shopee"],
  );
  assert.equal(pack.listings.length, 1);
  assert.equal(pack.listings[0].title.length, 120);
  assert.deepEqual(pack.points, ["Antibacterial bamboo", "Juice groove", "Hangs on the wall"]);
  assert.equal(pack.badge, "NEW");
  assert.deepEqual(pack.hashtags, ["#kitchen", "#bambooboard"]);
  assert.equal(pack.price.suggested, 39.9);
  assert.equal(pack.price.competitors[0].price, 35);
});

test("garbage in gives an empty but safe pack", () => {
  const p = cleanPack("nope", ["shopee", "lazada"]);
  assert.equal(p.product, "New product");
  assert.deepEqual(p.listings, []);
  assert.equal(p.price.suggested, null);
});

test("the price never goes below the margin floor", () => {
  const [s] = pricePlan({ cost: 20, suggested: 25, platforms: ["shopee"], feeRates: { shopee: 0.2 } });
  // 20 / (1 - 0.2 - 0.25) = 36.36 → 36.90
  assert.equal(s.floor, 36.9);
  assert.equal(s.price, 36.9);
  assert.equal(s.belowFloor, true);
  const [ok] = pricePlan({ cost: 20, suggested: 45, platforms: ["shopee"], feeRates: { shopee: 0.2 } });
  assert.equal(ok.price, 45.9);
  assert.equal(ok.belowFloor, false);
  assert.ok(ok.profit! > 0);
});

test("no cost: the team's suggestion stands; typical fees when the shop has no orders", () => {
  const plans = pricePlan({ cost: null, suggested: 30, platforms: ["shopee", "lazada"] });
  assert.equal(plans[0].floor, null);
  assert.equal(plans[0].price, 30.9);
  assert.equal(plans[1].feeRate, 0.16);
});
