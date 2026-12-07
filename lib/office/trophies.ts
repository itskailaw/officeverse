/** Milestone trophies, earned from the live figures (pure — unit-tested). */

export interface Trophy {
  id: string;
  title: string;
  icon: string;
  /** YYYY-MM-DD it was earned */
  date: string;
}

export interface TrophyFacts {
  monthRevenue: number;
  monthOrders: number;
  todayRevenue: number;
  todayOrders: number;
  target?: number;
}

const RULES: { id: string; title: string; icon: string; hit: (f: TrophyFacts) => boolean }[] = [
  { id: "mtd-10k", title: "First RM 10k month", icon: "🥉", hit: (f) => f.monthRevenue >= 10_000 },
  { id: "mtd-50k", title: "RM 50k month", icon: "🥈", hit: (f) => f.monthRevenue >= 50_000 },
  { id: "mtd-100k", title: "RM 100k month", icon: "🥇", hit: (f) => f.monthRevenue >= 100_000 },
  { id: "mtd-250k", title: "RM 250k month", icon: "🏆", hit: (f) => f.monthRevenue >= 250_000 },
  { id: "orders-500", title: "500 orders in a month", icon: "📦", hit: (f) => f.monthOrders >= 500 },
  { id: "orders-1000", title: "1,000 orders in a month", icon: "🚚", hit: (f) => f.monthOrders >= 1000 },
  { id: "day-100", title: "100 orders in a day", icon: "⚡", hit: (f) => f.todayOrders >= 100 },
  { id: "day-5k", title: "RM 5k day", icon: "💰", hit: (f) => f.todayRevenue >= 5000 },
  { id: "target", title: "Monthly target hit", icon: "🎯", hit: (f) => !!f.target && f.target > 0 && f.monthRevenue >= f.target },
];

/** Trophies newly earned (not already on the shelf). */
export function newTrophies(f: TrophyFacts, have: Trophy[], today: string): Trophy[] {
  const got = new Set(have.map((t) => t.id));
  return RULES.filter((r) => !got.has(r.id) && r.hit(f)).map((r) => ({ id: r.id, title: r.title, icon: r.icon, date: today }));
}

export const ALL_TROPHIES = RULES.map(({ id, title, icon }) => ({ id, title, icon }));
