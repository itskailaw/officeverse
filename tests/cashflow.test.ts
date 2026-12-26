import { test } from "node:test";
import assert from "node:assert/strict";
import { cashFlow } from "../lib/data/cashflow.ts";
import type { PayoutRow } from "../lib/data/payouts.ts";
import type { Inventory } from "../lib/data/inventory.ts";

const row = (gross: number, net: number | null): PayoutRow => ({ platform: "shopee", id: String(Math.random()), status: "SHIPPED", at: "2026-12-01", items: "", gross, net, fees: {}, state: net == null ? "waiting" : "final", cost: null });

test("incoming at the real fee rate, minus unpaid bills and uninvoiced deliveries", () => {
  const inv: Inventory = {
    skus: [],
    suppliers: [],
    receipts: [
      { id: "r1", date: "2026-12-01", supplier: "A", lines: [{ sku: "X", qty: 10, unit: "pcs", pcs: 10, price: 5 }] },
      { id: "r2", date: "2026-12-05", supplier: "A", lines: [{ sku: "X", qty: 4, unit: "pcs", pcs: 4, price: 5 }] },
    ],
    invoices: [
      { id: "i1", no: "INV-1", supplier: "A", date: "2026-12-02", receiptIds: ["r1"], lines: [{ sku: "X", pcs: 10, price: 5 }] },
      { id: "i0", no: "INV-0", supplier: "A", date: "2026-11-02", receiptIds: [], lines: [{ sku: "X", pcs: 2, price: 5 }], paid: "2026-11-10" },
    ],
  };
  const c = cashFlow([row(100, 80), row(100, null), row(50, null)], inv);
  assert.equal(c.keepRate, 0.8);
  assert.equal(c.incoming, 120);
  assert.equal(c.incomingOrders, 2);
  assert.deepEqual([c.bills, c.billCount, c.uninvoiced, c.deliveries], [50, 1, 20, 1]);
  assert.equal(c.net, 50);
  assert.equal(cashFlow([row(100, null)], undefined).incoming, 85, "default keep rate");
});
