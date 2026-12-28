/** Where buyers are: coarse location from the shipping address, and the summary (pure — unit-tested).
 * Only state, city and postcode are kept from an address — never the name, phone or street. */

export const MY_STATES = [
  "Johor", "Kedah", "Kelantan", "Kuala Lumpur", "Labuan", "Melaka", "Negeri Sembilan", "Pahang",
  "Penang", "Perak", "Perlis", "Putrajaya", "Sabah", "Sarawak", "Selangor", "Terengganu",
] as const;
export type MyState = (typeof MY_STATES)[number];
export const EAST: ReadonlySet<string> = new Set(["Sabah", "Sarawak", "Labuan"]);

export type Geo = { state: string | null; city: string | null; postcode: string | null };

/** Malaysian state from a 5-digit postcode (by its first two digits). */
export function stateFromPostcode(pc: string | null | undefined): MyState | null {
  const m = String(pc ?? "").match(/\b(\d{5})\b/);
  if (!m) return null;
  const n = Number(m[1].slice(0, 2));
  const full = Number(m[1]);
  if (n >= 1 && n <= 2) return "Perlis";
  if (n >= 5 && n <= 9) return "Kedah";
  if (n >= 10 && n <= 14) return "Penang";
  if (n >= 15 && n <= 18) return "Kelantan";
  if (n >= 20 && n <= 24) return "Terengganu";
  if ((n >= 25 && n <= 28) || n === 39 || n === 49 || n === 69) return "Pahang";
  if (n >= 30 && n <= 36) return "Perak";
  if (full >= 50000 && full <= 60999) return "Kuala Lumpur";
  if (n === 62) return "Putrajaya";
  if ((n >= 40 && n <= 48) || (n >= 63 && n <= 68)) return "Selangor";
  if (n >= 70 && n <= 73) return "Negeri Sembilan";
  if (n >= 75 && n <= 78) return "Melaka";
  if (n >= 79 && n <= 86) return "Johor";
  if (n === 87) return "Labuan";
  if (n >= 88 && n <= 91) return "Sabah";
  if (n >= 93 && n <= 98) return "Sarawak";
  return null;
}

const ALIAS: Record<string, MyState> = {
  "pulau pinang": "Penang", "penang": "Penang", "malacca": "Melaka", "melaka": "Melaka",
  "wilayah persekutuan kuala lumpur": "Kuala Lumpur", "w.p. kuala lumpur": "Kuala Lumpur", "wp kuala lumpur": "Kuala Lumpur", "kl": "Kuala Lumpur",
  "wilayah persekutuan putrajaya": "Putrajaya", "w.p. putrajaya": "Putrajaya", "wp putrajaya": "Putrajaya",
  "wilayah persekutuan labuan": "Labuan", "w.p. labuan": "Labuan", "wp labuan": "Labuan",
  "negri sembilan": "Negeri Sembilan",
};

/** A state name as the marketplaces write it → our name (or null). */
export function normState(s: string | null | undefined): MyState | null {
  const t = String(s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!t || t.includes("*")) return null;
  if (ALIAS[t]) return ALIAS[t];
  for (const st of MY_STATES) if (t === st.toLowerCase() || t.endsWith(" " + st.toLowerCase())) return st;
  return null;
}

const tidyCity = (c: string | null | undefined) => {
  const t = String(c ?? "").replace(/\s+/g, " ").trim();
  if (!t || t.includes("*") || t.length > 40) return null;
  return t.toLowerCase().replace(/\b\w/g, (x) => x.toUpperCase());
};

/** Coarse location from an address; the postcode wins over a typed state name. */
export function geoOf(a: { state?: string | null; city?: string | null; postcode?: string | null } | null | undefined): Geo | null {
  if (!a) return null;
  const pc = String(a.postcode ?? "").match(/\b\d{5}\b/)?.[0] ?? null;
  const state = stateFromPostcode(pc) ?? normState(a.state);
  const city = tidyCity(a.city);
  if (!state && !city) return null;
  return { state, city, postcode: pc };
}

export type BuyerRow = { amount: number; geo: Geo | null; buyer?: string | null; items?: { name: string; qty: number }[] };
export type StateLine = { state: string; orders: number; sales: number; share: number; avg: number; top: string | null };
export type BuyerSummary = {
  orders: number;
  located: number;
  states: StateLine[];
  cities: { city: string; state: string | null; orders: number; sales: number }[];
  eastShare: number | null;
  repeatShare: number | null;
  buyers: number | null;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export function buyerSummary(rows: BuyerRow[]): BuyerSummary {
  const st = new Map<string, { orders: number; sales: number; items: Map<string, number> }>();
  const ct = new Map<string, { city: string; state: string | null; orders: number; sales: number }>();
  const buyers = new Map<string, number>();
  let located = 0;
  for (const r of rows) {
    if (r.buyer) buyers.set(r.buyer, (buyers.get(r.buyer) ?? 0) + 1);
    const g = r.geo;
    if (!g || (!g.state && !g.city)) continue;
    located++;
    if (g.state) {
      const s = st.get(g.state) ?? { orders: 0, sales: 0, items: new Map() };
      s.orders++;
      s.sales += r.amount;
      for (const it of r.items ?? []) s.items.set(it.name, (s.items.get(it.name) ?? 0) + (it.qty || 1));
      st.set(g.state, s);
    }
    if (g.city) {
      const k = `${g.city}|${g.state ?? ""}`;
      const c = ct.get(k) ?? { city: g.city, state: g.state, orders: 0, sales: 0 };
      c.orders++;
      c.sales += r.amount;
      ct.set(k, c);
    }
  }
  const withState = [...st.values()].reduce((a, s) => a + s.orders, 0);
  const states = [...st.entries()]
    .map(([state, s]) => ({
      state,
      orders: s.orders,
      sales: r2(s.sales),
      share: withState ? s.orders / withState : 0,
      avg: s.orders ? r2(s.sales / s.orders) : 0,
      top: [...s.items.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    }))
    .sort((a, b) => b.orders - a.orders || b.sales - a.sales);
  const east = states.filter((s) => EAST.has(s.state)).reduce((a, s) => a + s.orders, 0);
  const counted = [...buyers.values()];
  return {
    orders: rows.length,
    located,
    states,
    cities: [...ct.values()].sort((a, b) => b.orders - a.orders).slice(0, 10).map((c) => ({ ...c, sales: r2(c.sales) })),
    eastShare: withState ? east / withState : null,
    buyers: counted.length || null,
    repeatShare: counted.length >= 10 ? counted.filter((n) => n > 1).length / counted.length : null,
  };
}
