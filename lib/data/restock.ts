/** Supplier orders for stock that is running low (pure — unit-tested; used in the browser). */
import type { StockItem, StockStatus } from "./stock.ts";
import type { Inventory, InvSku } from "./inventory.ts";

export interface RestockLine {
  stockId: string;
  name: string;
  sku: string | null;
  left: number;
  perDay: number;
  /** pieces to order */
  pcs: number;
  /** boxes, when the SKU has a box size */
  boxes: number | null;
  pcsPerBox: number | null;
  price: number | null;
  amount: number | null;
}
export interface RestockOrder {
  supplier: string;
  lines: RestockLine[];
  total: number | null;
}

/** The inventory SKU that a stock item draws on: its keys are "sku:ABC" or product|variation. */
function invSkuOf(item: StockItem, skus: InvSku[]): InvSku | undefined {
  const fromKeys = item.keys.filter((k) => k.startsWith("sku:")).map((k) => k.slice(4).toLowerCase());
  return skus.find((s) => fromKeys.includes(s.sku.toLowerCase())) ?? skus.find((s) => s.sku.toLowerCase() === item.name.trim().toLowerCase());
}

/** The last price paid for a SKU (newest stock-in), else the SKU's price. */
function lastPrice(inv: Inventory, sku: string): number | null {
  const rs = [...(inv.receipts ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  for (const r of rs) {
    const l = r.lines.find((x) => x.sku.toLowerCase() === sku.toLowerCase() && x.price > 0);
    if (l) return l.price;
  }
  return null;
}
function lastSupplier(inv: Inventory, sku: string): string | null {
  const rs = [...(inv.receipts ?? [])].sort((a, b) => b.date.localeCompare(a.date));
  return rs.find((r) => r.lines.some((x) => x.sku.toLowerCase() === sku.toLowerCase()))?.supplier ?? null;
}

/**
 * Enough to cover the lead time plus `coverDays` of selling, minus what's left; rounded up to whole boxes.
 * Only items that are low or out, grouped by supplier ("" = no supplier known yet).
 */
export function restockOrders(levels: StockStatus[], items: StockItem[], inv: Inventory | undefined, coverDays = 30): RestockOrder[] {
  const skus = inv?.skus ?? [];
  const by = new Map<string, RestockLine[]>();
  for (const l of levels) {
    if (l.level !== "low" && l.level !== "out") continue;
    const item = items.find((i) => i.id === l.id);
    if (!item) continue;
    const s = invSkuOf(item, skus);
    const lead = item.leadDays ?? 7;
    const need = Math.ceil(Math.max(0, l.perDay * (lead + coverDays) - Math.max(0, l.left)));
    let pcs = Math.max(need, item.reorderAt ? item.reorderAt * 2 - Math.max(0, l.left) : 0, 1);
    const per = s?.pcsPerBox && s.pcsPerBox > 1 ? s.pcsPerBox : null;
    const boxes = per ? Math.max(1, Math.ceil(pcs / per)) : null;
    if (per && boxes) pcs = boxes * per;
    const price = s ? (lastPrice(inv!, s.sku) ?? s.price ?? null) : null;
    const supplier = (s && (s.supplier || lastSupplier(inv!, s.sku))) || "";
    const line: RestockLine = { stockId: l.id, name: item.name, sku: s?.sku ?? null, left: Math.max(0, l.left), perDay: l.perDay, pcs, boxes, pcsPerBox: per, price, amount: price != null ? Math.round(price * pcs * 100) / 100 : null };
    by.set(supplier, [...(by.get(supplier) ?? []), line]);
  }
  return [...by.entries()]
    .map(([supplier, lines]) => ({ supplier, lines, total: lines.every((x) => x.amount != null) ? Math.round(lines.reduce((a, x) => a + (x.amount ?? 0), 0) * 100) / 100 : null }))
    .sort((a, b) => (a.supplier ? 0 : 1) - (b.supplier ? 0 : 1) || a.supplier.localeCompare(b.supplier));
}

/** A short order message to paste into WhatsApp. */
export function orderMessage(o: RestockOrder, shop: string, lines = o.lines): string {
  const rows = lines.map((l) => `• ${l.sku ? `${l.sku} ` : ""}${l.sku && l.name.toLowerCase() !== l.sku.toLowerCase() ? `(${l.name}) ` : l.sku ? "" : `${l.name} `}× ${l.boxes ? `${l.boxes} box${l.boxes > 1 ? "es" : ""} (${l.pcs} pcs)` : `${l.pcs} pcs`}`);
  return [`Hi${o.supplier ? ` ${o.supplier}` : ""}, ${shop} would like to order:`, ...rows, "", "Please confirm the price and delivery date. Thank you!"].join("\n");
}
