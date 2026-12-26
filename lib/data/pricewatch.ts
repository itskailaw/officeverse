/** Competitor prices found on the web, compared with ours (pure — unit-tested). */

export interface Offer {
  title: string;
  shop?: string;
  platform: "shopee" | "lazada" | "other";
  price: number;
  url?: string;
  sold?: string;
}
export interface WatchResult {
  at: string;
  product: string;
  ours: number;
  offers: Offer[];
  note?: string;
}

/** Keep sensible offers: priced, not absurdly far from ours (other sizes or bundles), cheapest first, max 8. */
export function cleanOffers(raw: unknown, ours: number): Offer[] {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((o) => o as Partial<Offer>)
    .filter((o) => typeof o.price === "number" && o.price > 0 && o.title)
    .filter((o) => !ours || (Number(o.price) >= ours * 0.2 && Number(o.price) <= ours * 5))
    .map((o): Offer => ({
      title: String(o.title).slice(0, 140),
      shop: o.shop ? String(o.shop).slice(0, 60) : undefined,
      platform: o.platform === "shopee" || o.platform === "lazada" ? o.platform : /shopee/i.test(o.url ?? "") ? "shopee" : /lazada/i.test(o.url ?? "") ? "lazada" : "other",
      price: Math.round(Number(o.price) * 100) / 100,
      url: typeof o.url === "string" && /^https:\/\//.test(o.url) ? o.url : undefined,
      sold: o.sold ? String(o.sold).slice(0, 30) : undefined,
    }))
    .sort((a, b) => a.price - b.price)
    .slice(0, 8);
}

/** Cheapest rival and how much lower than us (0.12 = 12% cheaper). null when nobody is cheaper. */
export function undercut(r: Pick<WatchResult, "ours" | "offers">): { offer: Offer; gap: number } | null {
  const c = r.offers[0];
  if (!c || !r.ours || c.price >= r.ours) return null;
  return { offer: c, gap: (r.ours - c.price) / r.ours };
}

/** ISO week key "2026-W52" (Malaysia time), for the weekly automatic check. */
export function weekKey(now = Date.now()) {
  const d = new Date(now + 8 * 3600_000);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of this week
  const y = d.getUTCFullYear();
  const w = 1 + Math.floor((d.getTime() - Date.UTC(y, 0, 1)) / 604800000);
  return `${y}-W${String(w).padStart(2, "0")}`;
}
