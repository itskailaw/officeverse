/** Stock-in records and monthly supplier invoices (pure — unit-tested; used in the browser). */

export type Unit = "pcs" | "box";
export interface InvSku {
  sku: string;
  /** what it is (optional) */
  name?: string;
  /** pieces in one box, so quantities can be entered by the box */
  pcsPerBox?: number;
  /** supplier price per piece, RM */
  price?: number;
  /** usual supplier */
  supplier?: string;
  /** how it usually arrives (the stock-in row starts on this unit) */
  unit?: Unit;
}
export interface ReceiptLine {
  sku: string;
  qty: number;
  unit: Unit;
  /** pieces received (qty × pcs per box for boxes) */
  pcs: number;
  /** price per piece at the time, RM */
  price: number;
}
export interface Receipt {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  supplier: string;
  /** supplier's DO / invoice number */
  ref?: string;
  note?: string;
  lines: ReceiptLine[];
}
export interface InvoiceLine {
  sku: string;
  /** description (optional) */
  desc?: string;
  /** quantity in its unit (pcs or boxes); older invoices only have pcs */
  qty?: number;
  unit?: Unit;
  /** pieces in one box (box lines) */
  perBox?: number;
  /** RM per unit (per piece, or per box) */
  unitPrice?: number;
  /** pieces (0 when boxes of unknown size) */
  pcs: number;
  /** RM per piece */
  price: number;
}
/** A supplier invoice the CEO generates when ready, from chosen deliveries plus any lines keyed in by hand. */
export interface SupplierInvoice {
  id: string;
  /** invoice number, e.g. INV-202612-001 */
  no: string;
  supplier: string;
  /** YYYY-MM-DD */
  date: string;
  /** deliveries (stock-in records) on this invoice */
  receiptIds: string[];
  lines: InvoiceLine[];
  /** date paid */
  paid?: string;
  note?: string;
}
export interface Inventory {
  skus: InvSku[];
  suppliers: string[];
  receipts: Receipt[];
  /** generated supplier invoices (stock in no longer makes one by itself) */
  invoices?: SupplierInvoice[];
  /** old: "supplier|YYYY-MM" → date paid (monthly statements) */
  paid?: Record<string, string>;
}

export const DEFAULT_SKUS = [
  "WF", "WFR", "WFAC", "WFPPC", "ADAPTER", "EXTENSION", "WT", "WTR", "WTPPC", "WTST", "MB", "MBST", "SG", "SH", "SHR",
  "AF", "AFR", "JF", "JFP", "HSH", "UMB", "WFJ", "WFJR", "SEAL TAPE", "HOSE 2.0", "HOSE 3.0",
  "MDBC BOX (BIG)", "MDBC BOX (MEDIUM)", "MDBC BOX (SMALL)",
];

/** A fresh stock list. Offices set up with the wizard (`blank`) start with no SKUs; older offices get the original list. */
export const emptyInventory = (blank = false): Inventory => ({ skus: blank ? [] : DEFAULT_SKUS.map((sku) => ({ sku })), suppliers: [], receipts: [], invoices: [] });

/** Pieces for a quantity entered in pcs or boxes (null when boxes but the box size isn't set). */
export function toPcs(qty: number, unit: Unit, pcsPerBox?: number): number | null {
  if (!(qty > 0)) return 0;
  if (unit === "pcs") return Math.round(qty);
  return pcsPerBox && pcsPerBox > 0 ? Math.round(qty * pcsPerBox) : null;
}

export const money = (n: number) => Math.round(n * 100) / 100;
export const lineAmount = (l: Pick<ReceiptLine, "pcs" | "price">) => money(l.pcs * l.price);
export const receiptTotal = (r: Receipt) => money(r.lines.reduce((a, l) => a + lineAmount(l), 0));

export interface StatementRow {
  sku: string;
  pcs: number;
  price: number;
  amount: number;
}
/**
 * A supplier's statement for a month: every stock-in line, grouped by SKU and price
 * (the same SKU at two prices stays as two rows), plus the deliveries and the total to pay.
 */
export function monthStatement(inv: Inventory, supplier: string, month: string) {
  const receipts = inv.receipts.filter((r) => r.supplier === supplier && r.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
  const rows = new Map<string, StatementRow>();
  for (const r of receipts)
    for (const l of r.lines) {
      const k = `${l.sku}|${l.price}`;
      const row = rows.get(k) ?? { sku: l.sku, pcs: 0, price: l.price, amount: 0 };
      row.pcs += l.pcs;
      row.amount = money(row.pcs * row.price);
      rows.set(k, row);
    }
  const order = new Map(inv.skus.map((s, i) => [s.sku, i]));
  const list = [...rows.values()].sort((a, b) => (order.get(a.sku) ?? 999) - (order.get(b.sku) ?? 999) || a.price - b.price);
  return { receipts, rows: list, total: money(list.reduce((a, r) => a + r.amount, 0)), pcs: list.reduce((a, r) => a + r.pcs, 0) };
}

/** Pieces received per SKU in a date range (inclusive YYYY-MM-DD). */
export function receivedBySku(inv: Inventory, from: string, to: string) {
  const m = new Map<string, number>();
  for (const r of inv.receipts) if (r.date >= from && r.date <= to) for (const l of r.lines) m.set(l.sku, (m.get(l.sku) ?? 0) + l.pcs);
  return m;
}

// ───────────── supplier invoices (generated separately from stock in)

/** Deliveries not yet on any invoice (optionally for one supplier), oldest first. */
export function uninvoiced(inv: Inventory, supplier?: string) {
  const used = new Set((inv.invoices ?? []).flatMap((i) => i.receiptIds));
  return inv.receipts.filter((r) => !used.has(r.id) && (!supplier || r.supplier === supplier)).sort((a, b) => a.date.localeCompare(b.date));
}

/** The invoice a delivery is on, if any. */
export function invoiceOf(inv: Inventory, receiptId: string) {
  return (inv.invoices ?? []).find((i) => i.receiptIds.includes(receiptId));
}

/** A line as shown on the invoice: quantity in its own unit, the price per that unit, the amount. */
export function invLine(l: InvoiceLine) {
  const unit: Unit = l.unit ?? "pcs";
  const qty = l.qty ?? l.pcs;
  const unitPrice = l.unitPrice ?? (unit === "box" && l.perBox ? l.price * l.perBox : l.price);
  const pcs = unit === "box" ? (l.perBox ? Math.round(qty * l.perBox) : l.pcs || null) : qty;
  return { unit, qty, unitPrice, pcs, amount: money(qty * unitPrice) };
}

/** Build a line from what's typed: quantity + unit (+ pcs per box) and the price per unit. */
export function makeLine(sku: string, qty: number, unit: Unit, unitPrice: number, perBox?: number, desc?: string): InvoiceLine {
  const pb = unit === "box" && perBox && perBox > 0 ? perBox : undefined;
  const pcs = unit === "box" ? (pb ? Math.round(qty * pb) : 0) : qty;
  const price = unit === "box" ? (pb ? unitPrice / pb : 0) : unitPrice;
  return { sku: sku.trim(), desc: desc?.trim() || undefined, qty, unit, perBox: pb, unitPrice, pcs, price };
}

/** Invoice lines from deliveries (same SKU, unit, box size and price merged) plus lines keyed in by hand. */
export function invoiceLines(receipts: Receipt[], manual: InvoiceLine[] = [], skus: InvSku[] = []): InvoiceLine[] {
  const rows = new Map<string, InvoiceLine>();
  for (const r of receipts)
    for (const l of r.lines) {
      const perBox = l.unit === "box" && l.qty > 0 ? l.pcs / l.qty : undefined;
      const k = `${l.sku}|${l.unit}|${perBox ?? ""}|${l.price}`;
      const row = rows.get(k) ?? { sku: l.sku, desc: skus.find((s) => s.sku === l.sku)?.name, qty: 0, unit: l.unit, perBox, unitPrice: perBox ? money(l.price * perBox) : l.price, pcs: 0, price: l.price };
      row.qty = (row.qty ?? 0) + l.qty;
      row.pcs += l.pcs;
      rows.set(k, row);
    }
  const order = new Map(skus.map((s, i) => [s.sku, i]));
  const fromStock = [...rows.values()].sort((a, b) => (order.get(a.sku) ?? 999) - (order.get(b.sku) ?? 999) || a.price - b.price);
  return [...fromStock, ...manual.filter((l) => l.sku.trim() && invLine(l).qty > 0).map((l) => ({ ...l, sku: l.sku.trim() }))];
}

export const invoiceTotal = (i: Pick<SupplierInvoice, "lines">) => money(i.lines.reduce((a, l) => a + invLine(l).amount, 0));

/** Next invoice number for a date: INV-YYYYMM-001, -002, … */
export function nextInvoiceNo(inv: Inventory, date: string) {
  const prefix = `INV-${date.slice(0, 4)}${date.slice(5, 7)}-`;
  const n = (inv.invoices ?? []).filter((i) => i.no.startsWith(prefix)).map((i) => Number(i.no.slice(prefix.length)) || 0);
  return prefix + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0");
}
