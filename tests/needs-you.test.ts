import { test } from "node:test";
import assert from "node:assert/strict";
import { needsYou } from "../lib/data/needs-you.ts";

test("needs you: most urgent first, nothing when all clear", () => {
  assert.deepEqual(needsYou({}), []);
  const items = needsYou({
    pack: { toProcess: 2, toShip: 5, urgent: 3 },
    approvals: 1,
    unpaidInvoices: [{ no: "INV-202612-001", supplier: "BOTORU", total: 167 }],
    uninvoicedDeliveries: 2,
    lowStock: 4,
    adsBalance: 8,
    followUpsDue: 1,
  });
  assert.deepEqual(
    items.map((i) => i.id),
    ["urgent", "ads", "process", "approvals", "stock", "inv-INV-202612-001", "uninvoiced", "quotes"],
  );
  assert.equal(items[0].title, "3 parcels must ship today");
  assert.equal(items[0].go, "process");
  assert.equal(items.find((i) => i.id === "approvals")!.title, "1 approval waiting");
  assert.equal(items.find((i) => i.id === "inv-INV-202612-001")!.title, "Pay BOTORU · RM 167.00");
  assert.equal(items.find((i) => i.id === "uninvoiced")!.title, "2 deliveries not on an invoice");
  // ad balance fine → no item
  assert.equal(needsYou({ adsBalance: 120 }).length, 0);
});

test("needs you: failed tasks can be cleared; live work can't", () => {
  const items = needsYou({ failedTasks: 3, approvals: 1 });
  assert.equal(items.find((i) => i.id === "failed")!.clearable, true);
  assert.equal(items.find((i) => i.id === "approvals")!.clearable, undefined);
  assert.equal(needsYou({ failedTasks: 0 }).length, 0);
});
