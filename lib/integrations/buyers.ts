import "server-only";
import { createHash } from "node:crypto";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { buyerSummary, type BuyerRow, type Geo } from "@/lib/data/buyers";
import { STATUS } from "./summary";

/** A buyer id turned into a code that only counts repeat orders (can't be traced back). */
export const buyerKey = (ws: string, id: unknown) =>
  id === null || id === undefined || id === "" ? null : createHash("sha256").update(`${ws}:${id}`).digest("hex").slice(0, 16);

type Row = { external_order_id: string; raw: Record<string, unknown> | null };

/** Marketplaces can mask an address once an order is old: keep the location saved earlier. */
export async function keepGeo<T extends Row>(ws: string, platform: string, rows: T[]): Promise<T[]> {
  const missing = rows.filter((r) => !(r.raw as { geo?: Geo } | null)?.geo).map((r) => r.external_order_id);
  if (!missing.length) return rows;
  const sb = getAdminSupabase();
  const { data } = await sb.from("marketplace_orders").select("external_order_id, raw").eq("workspace_id", ws).eq("platform", platform).in("external_order_id", missing);
  const old = new Map((data ?? []).map((d) => [d.external_order_id as string, (d.raw ?? {}) as { geo?: Geo; buyer?: string }]));
  return rows.map((r) => {
    const o = old.get(r.external_order_id);
    if (!o?.geo) return r;
    return { ...r, raw: { ...(r.raw ?? {}), geo: o.geo, buyer: (r.raw as { buyer?: string })?.buyer ?? o.buyer ?? null } };
  });
}

/** Where buyers are, over the last `days` days of paid orders. */
export async function buyersFor(ws: string, days = 90) {
  const sb = getAdminSupabase();
  const since = new Date(Date.now() - days * 86400e3).toISOString();
  const rows: BuyerRow[] = [];
  const by: Record<string, { orders: number; located: number }> = {};
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await sb
      .from("marketplace_orders")
      .select("platform, status, gross_amount, items, raw")
      .eq("workspace_id", ws)
      .gte("ordered_at", since)
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const o of data ?? []) {
      const st = STATUS[o.platform as keyof typeof STATUS];
      if (st && st.notSales.has(String(o.status).toUpperCase())) continue;
      const raw = (o.raw ?? {}) as { geo?: Geo; buyer?: string };
      const p = (by[o.platform as string] ??= { orders: 0, located: 0 });
      p.orders++;
      if (raw.geo) p.located++;
      rows.push({
        amount: Number(o.gross_amount) || 0,
        geo: raw.geo ?? null,
        buyer: raw.buyer ?? null,
        items: ((o.items ?? []) as { name: string; qty: number }[]).map((i) => ({ name: i.name, qty: Number(i.qty) || 1 })),
      });
    }
    if (!data || data.length < 1000) break;
  }
  return { days, platforms: by, ...buyerSummary(rows) };
}
