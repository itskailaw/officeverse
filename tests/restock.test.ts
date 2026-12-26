import { test } from "node:test";
import assert from "node:assert/strict";
import { orderMessage, restockOrders } from "../lib/data/restock.ts";
import type { StockItem, StockStatus } from "../lib/data/stock.ts";
import type { Inventory } from "../lib/data/inventory.ts";

const items: StockItem[] = [
  { id: "a", name: "Board L", keys: ["sku:BB-L"], onHand: 50, countedAt: "2026-12-01", leadDays: 7 },
  { id: "b", name: "Peeler", keys: ["peeler|"], onHand: 10, countedAt: "2026-12-01" },
  { id: "c", name: "Ok item", keys: ["sku:OK"], onHand: 99, countedAt: "2026-12-01" },
];
const levels: StockStatus[] = [
  { id: "a", name: "Board L", left: 6, soldSince: 44, perDay: 2, daysLeft: 3, level: "low" },
  { id: "b", name: "Peeler", left: -1, soldSince: 11, perDay: 0.5, daysLeft: 0, level: "out" },
  { id: "c", name: "Ok item", left: 80, soldSince: 19, perDay: 1, daysLeft: 80, level: "ok" },
];
const inv: Inventory = {
  skus: [{ sku: "BB-L", pcsPerBox: 20, price: 9 }],
  suppliers: ["Ah Seng"],
  receipts: [
    { id: "r1", date: "2026-11-01", supplier: "Old Co", lines: [{ sku: "BB-L", qty: 1, unit: "box", pcs: 20, price: 8.5 }] },
    { id: "r2", date: "2026-12-01", supplier: "Ah Seng", lines: [{ sku: "BB-L", qty: 2, unit: "box", pcs: 40, price: 8.8 }] },
  ],
};

test("orders cover lead time + 30 days, in whole boxes, from the last supplier and price", () => {
  const o = restockOrders(levels, items, inv);
  assert.equal(o.length, 2);
  assert.equal(o[0].supplier, "Ah Seng");
  const l = o[0].lines[0];
  // 2/day × 37 days = 74 − 6 left = 68 → 4 boxes of 20
  assert.deepEqual([l.boxes, l.pcs, l.price, l.amount], [4, 80, 8.8, 704]);
  assert.equal(o[0].total, 704);
  assert.equal(o[1].supplier, "", "unknown supplier last");
  assert.equal(o[1].lines[0].pcs, 19); // 0.5 × 37 = 18.5 → 19, nothing left
  assert.equal(o[1].total, null);
});

test("WhatsApp message", () => {
  const o = restockOrders(levels, items, inv)[0];
  const m = orderMessage(o, "Sarah's Kitchen");
  assert.match(m, /^Hi Ah Seng, Sarah's Kitchen would like to order:/);
  assert.match(m, /• BB-L \(Board L\) × 4 boxes \(80 pcs\)/);
});
