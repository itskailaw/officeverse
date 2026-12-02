import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SKUS, emptyInventory, monthStatement, receiptTotal, receivedBySku, toPcs, type Inventory } from "../lib/data/inventory.ts";

test("all 29 SKUs are set up", () => {
  assert.equal(DEFAULT_SKUS.length, 29);
  assert.equal(new Set(DEFAULT_SKUS).size, 29);
  assert.equal(emptyInventory().skus.length, 29);
});

test("boxes convert to pieces", () => {
  assert.equal(toPcs(3, "box", 50), 150);
  assert.equal(toPcs(7, "pcs"), 7);
  assert.equal(toPcs(2, "box"), null); // box size not set yet
});

test("monthly statement groups by SKU and price and totals to the sen", () => {
  const inv: Inventory = {
    skus: [{ sku: "WF" }, { sku: "WFR" }],
    suppliers: ["Acme"],
    receipts: [
      { id: "1", date: "2026-11-03", supplier: "Acme", lines: [{ sku: "WFR", qty: 2, unit: "box", pcs: 100, price: 1.15 }, { sku: "WF", qty: 20, unit: "pcs", pcs: 20, price: 12.5 }] },
      { id: "2", date: "2026-11-20", supplier: "Acme", lines: [{ sku: "WF", qty: 10, unit: "pcs", pcs: 10, price: 12.5 }, { sku: "WF", qty: 5, unit: "pcs", pcs: 5, price: 13 }] },
      { id: "3", date: "2026-12-01", supplier: "Acme", lines: [{ sku: "WF", qty: 1, unit: "pcs", pcs: 1, price: 12.5 }] },
      { id: "4", date: "2026-11-05", supplier: "Other", lines: [{ sku: "WF", qty: 1, unit: "pcs", pcs: 1, price: 9 }] },
    ],
  };
  const s = monthStatement(inv, "Acme", "2026-11");
  assert.equal(s.receipts.length, 2);
  assert.deepEqual(s.rows.map((r) => [r.sku, r.pcs, r.price, r.amount]), [["WF", 30, 12.5, 375], ["WF", 5, 13, 65], ["WFR", 100, 1.15, 115]]);
  assert.equal(s.total, 555);
  assert.equal(receiptTotal(inv.receipts[0]), 365);
  assert.equal(receivedBySku(inv, "2026-11-01", "2026-11-30").get("WF"), 36);
});

test("invoices: made separately from stock in, from chosen deliveries plus manual lines", async () => {
  const { emptyInventory, uninvoiced, invoiceLines, invoiceTotal, nextInvoiceNo, invoiceOf } = await import("../lib/data/inventory.ts");
  const inv = emptyInventory();
  inv.receipts = [
    { id: "r1", date: "2026-12-01", supplier: "BOTORU", lines: [{ sku: "WF", qty: 10, unit: "pcs", pcs: 10, price: 2 }] },
    { id: "r2", date: "2026-12-03", supplier: "BOTORU", lines: [{ sku: "WF", qty: 5, unit: "pcs", pcs: 5, price: 2 }, { sku: "WFR", qty: 2, unit: "box", pcs: 40, price: 0.5 }] },
    { id: "r3", date: "2026-12-02", supplier: "ABC", lines: [{ sku: "MB", qty: 1, unit: "pcs", pcs: 1, price: 9 }] },
  ];
  // saving stock in alone puts nothing on an invoice
  assert.equal(uninvoiced(inv).length, 3);
  assert.deepEqual(uninvoiced(inv, "BOTORU").map((r) => r.id), ["r1", "r2"]);
  const lines = invoiceLines(inv.receipts.filter((r) => r.supplier === "BOTORU"), [{ sku: " Courier ", pcs: 1, price: 15 }, { sku: "", pcs: 3, price: 1 }], inv.skus);
  assert.deepEqual(lines.map((l) => [l.sku, l.pcs, l.price]), [["WF", 15, 2], ["WFR", 40, 0.5], ["Courier", 1, 15]]);
  assert.equal(invoiceTotal({ lines }), 65);
  assert.equal(nextInvoiceNo(inv, "2026-12-05"), "INV-202612-001");
  inv.invoices = [{ id: "i1", no: "INV-202612-001", supplier: "BOTORU", date: "2026-12-05", receiptIds: ["r1"], lines }];
  assert.equal(nextInvoiceNo(inv, "2026-12-20"), "INV-202612-002");
  assert.equal(nextInvoiceNo(inv, "2027-01-02"), "INV-202701-001");
  assert.deepEqual(uninvoiced(inv, "BOTORU").map((r) => r.id), ["r2"]);
  assert.equal(invoiceOf(inv, "r1")?.no, "INV-202612-001");
});

test("invoice lines keep boxes as boxes (priced per box) and old pcs-only lines still work", async () => {
  const { invoiceLines, invLine, invoiceTotal, makeLine } = await import("../lib/data/inventory.ts");
  const lines = invoiceLines([
    { id: "r1", date: "2026-12-01", supplier: "S", lines: [{ sku: "WFR", qty: 2, unit: "box", pcs: 40, price: 3.4 }, { sku: "WF", qty: 10, unit: "pcs", pcs: 10, price: 21 }] },
    { id: "r2", date: "2026-12-02", supplier: "S", lines: [{ sku: "WFR", qty: 3, unit: "box", pcs: 60, price: 3.4 }] },
  ]);
  const wfr = invLine(lines.find((l) => l.sku === "WFR")!);
  assert.deepEqual([wfr.qty, wfr.unit, wfr.unitPrice, wfr.pcs, wfr.amount], [5, "box", 68, 100, 340]);
  assert.equal(invoiceTotal({ lines }), 550);
  // an invoice made before units existed
  assert.deepEqual(invLine({ sku: "MB", pcs: 60, price: 13 }), { unit: "pcs", qty: 60, unitPrice: 13, pcs: 60, amount: 780 });
  // keyed in by box without knowing the box size
  const l = makeLine("SEAL TAPE", 2, "box", 27.5);
  assert.deepEqual([invLine(l).amount, invLine(l).pcs], [55, null]);
  assert.equal(invLine(makeLine("SH", 3, "box", 190, 10)).pcs, 30);
});
