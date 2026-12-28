import "server-only";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { geoOf, type Geo } from "@/lib/data/buyers";
import { listIntegrations } from "./store";
import { getWsState, setWsState } from "./ws-state";
import { buyerKey } from "./buyers";
import { shopGet, shopeeConfig } from "./shopee/api";
import { validToken as shopeeToken } from "./shopee/sync";
import { lazadaGet, lazadaConfig } from "./lazada/api";
import { validToken as lazadaToken } from "./lazada/sync";
import { lazadaTime } from "./lazada/sign";

const DAYS = 90;
const MAX = 600; // orders per run; the next run carries on

type Fix = { id: string; geo: Geo | null; buyer?: string | null };

async function save(ws: string, platform: string, fixes: Fix[]) {
  const sb = getAdminSupabase();
  let n = 0;
  for (let i = 0; i < fixes.length; i += 100) {
    const part = fixes.slice(i, i + 100);
    const { data } = await sb.from("marketplace_orders").select("external_order_id, raw").eq("workspace_id", ws).eq("platform", platform).in("external_order_id", part.map((f) => f.id));
    const raw = new Map((data ?? []).map((d) => [d.external_order_id as string, (d.raw ?? {}) as Record<string, unknown>]));
    const jobs = part
      .filter((f) => raw.has(f.id))
      .map((f) => {
        const r = raw.get(f.id)!;
        // "geo: null" marks it as looked at, so it isn't fetched again
        const next = { ...r, geo: f.geo ?? (r.geo as Geo | undefined) ?? null, ...(f.buyer ? { buyer: f.buyer } : {}) };
        return sb.from("marketplace_orders").update({ raw: next }).eq("workspace_id", ws).eq("platform", platform).eq("external_order_id", f.id);
      });
    for (let j = 0; j < jobs.length; j += 20) {
      const res = await Promise.all(jobs.slice(j, j + 20));
      n += res.filter((x) => !x.error).length;
    }
  }
  return n;
}

/** Fills in the buyer location of orders synced before it was collected (last 90 days). */
export async function backfillBuyers(ws: string): Promise<{ updated: number; done: boolean }> {
  const state = await getWsState<{ shopee?: boolean; lazada?: boolean; lazadaOffset?: number }>(ws, "buyers-backfill", {});
  const sb = getAdminSupabase();
  const since = new Date(Date.now() - DAYS * 86400e3);
  let updated = 0;

  const scfg = shopeeConfig();
  if (!state.shopee && scfg) {
    const { data } = await sb
      .from("marketplace_orders")
      .select("external_order_id")
      .eq("workspace_id", ws)
      .eq("platform", "shopee")
      .gte("ordered_at", since.toISOString())
      .is("raw->geo", null)
      .limit(MAX);
    const ids = (data ?? []).map((d) => d.external_order_id as string);
    const shops = (await listIntegrations(ws, "shopee")).filter((r) => r.status === "connected");
    if (ids.length && shops.length) {
      const fixes: Fix[] = [];
      for (const shop of shops) {
        const token = await shopeeToken(scfg, shop);
        const left = ids.filter((id) => !fixes.some((f) => f.id === id));
        for (let i = 0; i < left.length; i += 50) {
          const r = await shopGet<{ response?: { order_list?: { order_sn: string; buyer_user_id?: number; recipient_address?: { city?: string; state?: string; zipcode?: string } }[] } }>(
            scfg,
            "/api/v2/order/get_order_detail",
            { order_sn_list: left.slice(i, i + 50).join(","), response_optional_fields: "buyer_user_id,recipient_address" },
            token,
            Number(shop.shop_id),
          ).catch(() => null);
          for (const o of r?.response?.order_list ?? [])
            fixes.push({ id: o.order_sn, geo: geoOf({ state: o.recipient_address?.state, city: o.recipient_address?.city, postcode: o.recipient_address?.zipcode }), buyer: buyerKey(ws, o.buyer_user_id) });
        }
      }
      // orders no shop returned: mark as looked at
      for (const id of ids) if (!fixes.some((f) => f.id === id)) fixes.push({ id, geo: null });
      updated += await save(ws, "shopee", fixes);
    }
    if (ids.length < MAX) state.shopee = true;
  }

  const lcfg = lazadaConfig();
  const lz = (await listIntegrations(ws, "lazada")).filter((r) => r.status === "connected");
  if (!state.lazada && lcfg && lz.length) {
    const token = await lazadaToken(lcfg, lz[0]);
    let offset = state.lazadaOffset ?? 0;
    const fixes: Fix[] = [];
    let end = false;
    while (fixes.length < MAX) {
      const d = await lazadaGet<{ orders?: { order_id: number | string; address_shipping?: { city?: string; post_code?: string; address3?: string } }[] }>(
        lcfg,
        "/orders/get",
        { created_after: lazadaTime(since), sort_by: "created_at", sort_direction: "ASC", offset, limit: 100 },
        token,
      ).catch(() => null);
      const list = d?.orders ?? [];
      for (const o of list) fixes.push({ id: String(o.order_id), geo: geoOf({ state: o.address_shipping?.address3, city: o.address_shipping?.city, postcode: o.address_shipping?.post_code }) });
      offset += list.length;
      if (list.length < 100) {
        end = true;
        break;
      }
    }
    updated += await save(ws, "lazada", fixes);
    state.lazadaOffset = offset;
    if (end) state.lazada = true;
  } else if (!lz.length) state.lazada = true;
  if (!scfg) state.shopee = true;

  await setWsState(ws, "buyers-backfill", state);
  return { updated, done: !!state.shopee && !!state.lazada };
}
