import "server-only";
import { competitorPrices } from "@/lib/ai/server/pricewatch";
import { undercut, weekKey, type WatchResult } from "@/lib/data/pricewatch";
import { meter } from "@/lib/billing/server";
import { getWsState, setWsState } from "./ws-state";
import { listIntegrations } from "./store";
import { escapeHtml, sendTelegram } from "./telegram";
import { sendPush, pushText } from "./webpush";

export type Watched = WatchResult & { variation?: string; watch?: boolean };
export type WatchMap = Record<string, Watched>;

export const getWatches = (ws: string) => getWsState<WatchMap>(ws, "pricewatch", {});

/** Check one product now (counts as one AI task) and remember the result. */
export async function checkPrice(ws: string, key: string, p: { product: string; variation?: string; ours: number; watch?: boolean }) {
  await meter(ws, "ai");
  const r = await competitorPrices(p);
  const all = await getWatches(ws);
  all[key] = { ...r, variation: p.variation, watch: p.watch ?? all[key]?.watch ?? true };
  // keep the 30 most recent
  const keep = Object.entries(all).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 30);
  await setWsState(ws, "pricewatch", Object.fromEntries(keep));
  return all[key];
}

export async function setWatch(ws: string, key: string, watch: boolean) {
  const all = await getWatches(ws);
  if (all[key]) all[key].watch = watch;
  await setWsState(ws, "pricewatch", all);
}

/** Once a week (Monday from 10am Malaysia time): re-check watched products (max 5) and tell the owner who undercuts by 10%+. */
export async function weeklyPriceWatch(ws: string, now = new Date()) {
  const kl = new Date(now.getTime() + 8 * 3600_000);
  if (kl.getUTCDay() !== 1 || kl.getUTCHours() < 10) return;
  const wk = weekKey(now.getTime());
  if ((await getWsState<string>(ws, "pricewatch-week", "")) === wk) return;
  await setWsState(ws, "pricewatch-week", wk);
  const all = await getWatches(ws);
  const due = Object.entries(all).filter(([, w]) => w.watch).slice(0, 5);
  const lines: string[] = [];
  for (const [key, w] of due) {
    const r = await checkPrice(ws, key, { product: w.product, variation: w.variation, ours: w.ours }).catch(() => null);
    const u = r && undercut(r);
    if (u && u.gap >= 0.1) lines.push(`• <b>${escapeHtml(w.product)}</b>: RM ${u.offer.price.toFixed(2)} at ${escapeHtml(u.offer.shop || u.offer.platform)} (you RM ${w.ours.toFixed(2)}, ${Math.round(u.gap * 100)}% lower)`);
  }
  if (!lines.length) return;
  const text = `🏷️ <b>Price watch</b>: cheaper sellers this week\n${lines.join("\n")}\n\nOpen Prices & margin to compare.`;
  const tg = (await listIntegrations(ws, "telegram")).find((r) => r.status === "connected" && r.shop_id);
  if (tg?.shop_id) await sendTelegram(tg.shop_id, text).catch(() => {});
  await sendPush(ws, { title: "🏷️ Cheaper sellers found", body: pushText(lines.join("\n")), url: "/office", tag: "pricewatch" }).catch(() => {});
}
