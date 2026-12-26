import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanOffers, undercut, weekKey } from "../lib/data/pricewatch.ts";

test("offers: priced, near our price, cheapest first, safe links", () => {
  const o = cleanOffers(
    [
      { title: "Board A", price: 29.9, url: "https://shopee.com.my/a", shop: "x" },
      { title: "Bundle of 10", price: 400 },
      { title: "No price" },
      { title: "Board B", price: 31, url: "javascript:alert(1)" },
      { title: "Sticker", price: 1 },
    ],
    34.9,
  );
  assert.deepEqual(o.map((x) => [x.title, x.platform, x.url]), [["Board A", "shopee", "https://shopee.com.my/a"], ["Board B", "other", undefined]]);
  assert.deepEqual(cleanOffers("nope", 10), []);
});

test("undercut and week key", () => {
  const u = undercut({ ours: 40, offers: [{ title: "a", platform: "shopee", price: 34 }] });
  assert.equal(u?.gap.toFixed(2), "0.15");
  assert.equal(undercut({ ours: 30, offers: [{ title: "a", platform: "shopee", price: 34 }] }), null);
  assert.equal(weekKey(Date.parse("2026-12-26T04:00:00Z")), "2026-W52");
  assert.equal(weekKey(Date.parse("2027-01-04T04:00:00Z")), "2027-W01");
});
