/** Cash flow at a glance: marketplace money still to come vs supplier bills still to pay (pure — unit-tested). */
import type { PayoutRow } from "./payouts.ts";
import { invoiceTotal, receiptTotal, uninvoiced, type Inventory } from "./inventory.ts";

export interface CashFlow {
  /** shipped or unshipped orders with no payout yet, at the usual fee rate */
  incoming: number;
  incomingOrders: number;
  /** what's left of sales after fees, from orders that have payout data (0.85 when none yet) */
  keepRate: number;
  /** supplier invoices not marked paid */
  bills: number;
  billCount: number;
  /** deliveries received but not on an invoice yet */
  uninvoiced: number;
  deliveries: number;
  net: number;
}

const money = (n: number) => Math.round(n * 100) / 100;

export function cashFlow(rows: PayoutRow[], inv: Inventory | undefined): CashFlow {
  let g = 0, n = 0;
  for (const r of rows) if (r.net != null && r.gross > 0) (g += r.gross), (n += r.net);
  const keepRate = g > 0 ? Math.min(1, Math.max(0.5, n / g)) : 0.85;
  const pending = rows.filter((r) => r.net == null);
  const incoming = money(pending.reduce((a, r) => a + r.gross * keepRate, 0));
  const open = (inv?.invoices ?? []).filter((i) => !i.paid);
  const bills = money(open.reduce((a, i) => a + invoiceTotal(i), 0));
  const loose = inv ? uninvoiced(inv) : [];
  const un = money(loose.reduce((a, r) => a + receiptTotal(r), 0));
  return { incoming, incomingOrders: pending.length, keepRate, bills, billCount: open.length, uninvoiced: un, deliveries: loose.length, net: money(incoming - bills - un) };
}
