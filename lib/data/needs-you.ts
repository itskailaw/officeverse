/** The "Needs you" list: everything waiting on the CEO, most urgent first (pure — unit-tested). */

export type NeedGo = "process" | "ship" | "approvals" | "invoices" | "stockin" | "stock" | "ads" | "artides" | "quotes" | "amare" | "tasks";

export interface NeedItem {
  id: string;
  icon: string;
  title: string;
  sub?: string;
  tone: "red" | "amber" | "sky";
  go: NeedGo;
  /** can be cleared from the list (it reflects something already past, not live work) */
  clearable?: boolean;
}

export interface NeedFacts {
  pack?: { toProcess: number; toShip: number; urgent: number } | null;
  approvals?: number;
  unpaidInvoices?: { no: string; supplier: string; total: number }[];
  uninvoicedDeliveries?: number;
  lowStock?: number;
  adsBalance?: number | null;
  artidesOverdue?: number;
  followUpsDue?: number;
  amareOverdue?: number;
  failedTasks?: number;
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const rm = (n: number) => `RM ${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const RANK = { red: 0, amber: 1, sky: 2 } as const;

export function needsYou(f: NeedFacts): NeedItem[] {
  const out: NeedItem[] = [];
  const p = f.pack;
  if (p?.urgent) out.push({ id: "urgent", icon: "🚨", title: `${plural(p.urgent, "parcel")} must ship today`, sub: "Print the airway bills before the courier cut-off", tone: "red", go: p.toProcess ? "process" : "ship" });
  if (p?.toProcess) out.push({ id: "process", icon: "📦", title: `${plural(p.toProcess, "order")} to arrange`, sub: "To process — arrange drop-off", tone: "amber", go: "process" });
  if (f.approvals) out.push({ id: "approvals", icon: "✋", title: `${plural(f.approvals, "approval")} waiting`, sub: "Your staff need your OK", tone: "amber", go: "approvals" });
  if (f.lowStock) out.push({ id: "stock", icon: "📉", title: `${plural(f.lowStock, "item")} running low`, sub: "Check stock and restock", tone: "amber", go: "stock" });
  if (f.adsBalance != null && f.adsBalance < 30) out.push({ id: "ads", icon: "📣", title: `Shopee Ads balance ${rm(f.adsBalance)}`, sub: "Top up so ads keep running", tone: f.adsBalance < 10 ? "red" : "amber", go: "ads" });
  for (const iv of f.unpaidInvoices ?? []) out.push({ id: `inv-${iv.no}`, icon: "🧾", title: `Pay ${iv.supplier} · ${rm(iv.total)}`, sub: `Invoice ${iv.no} is unpaid`, tone: "sky", go: "invoices" });
  if (f.uninvoicedDeliveries) out.push({ id: "uninvoiced", icon: "🗂️", title: `${plural(f.uninvoicedDeliveries, "delivery", "deliveries")} not on an invoice`, sub: "Make the supplier invoice when ready", tone: "sky", go: "invoices" });
  if (f.artidesOverdue) out.push({ id: "artides", icon: "🛠️", title: `${plural(f.artidesOverdue, "milestone")} overdue`, sub: "Artides Home projects", tone: "amber", go: "artides" });
  if (f.followUpsDue) out.push({ id: "quotes", icon: "📞", title: `${plural(f.followUpsDue, "quotation")} to follow up`, sub: "Artides Home quotations", tone: "sky", go: "quotes" });
  if (f.amareOverdue) out.push({ id: "amare", icon: "🌐", title: `${plural(f.amareOverdue, "job")} overdue`, sub: "Amare Localization", tone: "amber", go: "amare" });
  if (f.failedTasks) out.push({ id: "failed", icon: "⚠️", title: `${plural(f.failedTasks, "task")} failed`, sub: "Check what went wrong", tone: "amber", go: "tasks", clearable: true });
  return out.sort((a, b) => RANK[a.tone] - RANK[b.tone]);
}
