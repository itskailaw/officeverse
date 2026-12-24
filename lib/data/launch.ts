// New product launch: the pack the team prepares from a product photo (pure — unit-tested; server and browser).

import { priceForMargin, roundPrice } from "./pricing.ts";

export type LaunchPlatform = "shopee" | "lazada";
export const TITLE_MAX: Record<LaunchPlatform, number> = { shopee: 120, lazada: 255 };
/** typical share kept by the marketplace when the shop has no settled orders yet */
export const TYPICAL_FEE: Record<LaunchPlatform, number> = { shopee: 0.18, lazada: 0.16 };

export interface LaunchListing {
  platform: LaunchPlatform;
  lang: "en" | "ms";
  title: string;
  description: string;
  keywords: string[];
}

export interface Competitor {
  name: string;
  price: number | null;
  note: string;
}

export interface LaunchPack {
  product: string;
  category: string;
  tagline: string;
  /** 3–5 short selling points, for posters and the video */
  points: string[];
  /** a short line for the poster badge, e.g. "NEW" or "BPA-FREE" */
  badge: string;
  listings: LaunchListing[];
  hashtags: string[];
  price: { suggested: number | null; low: number | null; high: number | null; why: string; competitors: Competitor[] };
  /** things the team needs to know from the owner */
  ask: string[];
}

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+\n/g, "\n").trim().slice(0, max) : "");
const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => txt(x, max)).filter(Boolean).slice(0, n) : []);
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/[^\d.]/g, "")) : NaN;
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
};

/** Clean whatever the AI sent back into a pack (only the chosen platforms, titles within each platform's limit). */
export function cleanPack(raw: unknown, platforms: LaunchPlatform[]): LaunchPack {
  const r = (raw ?? {}) as Record<string, unknown>;
  const p = (r.price ?? {}) as Record<string, unknown>;
  const listings = (Array.isArray(r.listings) ? r.listings : [])
    .map((l) => l as Record<string, unknown>)
    .map((l) => {
      const platform: LaunchPlatform = l.platform === "lazada" ? "lazada" : "shopee";
      return { platform, lang: l.lang === "ms" ? ("ms" as const) : ("en" as const), title: txt(l.title, TITLE_MAX[platform]), description: txt(l.description, 6000), keywords: list(l.keywords, 20, 60) };
    })
    .filter((l) => l.title && platforms.includes(l.platform));
  return {
    product: txt(r.product, 120) || "New product",
    category: txt(r.category, 80),
    tagline: txt(r.tagline, 80),
    points: list(r.points, 5, 60),
    badge: txt(r.badge, 16).toUpperCase(),
    listings,
    hashtags: list(r.hashtags, 12, 40).map((h) => (h.startsWith("#") ? h : `#${h}`).replace(/\s+/g, "")),
    price: {
      suggested: num(p.suggested),
      low: num(p.low),
      high: num(p.high),
      why: txt(p.why, 800),
      competitors: (Array.isArray(p.competitors) ? p.competitors : []).slice(0, 8).map((c) => {
        const x = c as Record<string, unknown>;
        return { name: txt(x.name, 120) || "Competitor", price: num(x.price), note: txt(x.note, 200) };
      }),
    },
    ask: list(r.ask, 6, 300),
  };
}

export interface PricePlan {
  platform: LaunchPlatform;
  feeRate: number;
  /** lowest price that still makes the target margin */
  floor: number | null;
  /** what we recommend: the team's suggestion, never below the floor */
  price: number | null;
  profit: number | null;
  margin: number | null;
  belowFloor: boolean;
}

/** Per platform: the floor price for the target margin and the recommended price (shop-style ending). */
export function pricePlan(o: { cost: number | null; suggested: number | null; platforms: LaunchPlatform[]; feeRates?: Partial<Record<LaunchPlatform, number | null>>; target?: number }): PricePlan[] {
  const target = o.target ?? 0.25;
  return o.platforms.map((platform) => {
    const feeRate = o.feeRates?.[platform] ?? TYPICAL_FEE[platform];
    const rawFloor = o.cost ? priceForMargin(o.cost, feeRate, target) : null;
    const floor = rawFloor ? roundPrice(rawFloor, "90") : null;
    const want = o.suggested ?? floor;
    const belowFloor = !!(o.suggested && floor && o.suggested < floor);
    const price = want == null ? null : roundPrice(floor ? Math.max(want, floor) : want, "90");
    const profit = price != null && o.cost != null ? Math.round((price * (1 - feeRate) - o.cost) * 100) / 100 : null;
    return { platform, feeRate, floor, price, profit, margin: profit != null && price ? profit / price : null, belowFloor };
  });
}
