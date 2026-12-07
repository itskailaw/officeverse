// Live dashboard on the office TV walls (boardroom, finance). Walk up and press E (or click it)
// to switch pages. Pure, unit-tested.

export const WALL_TABS = ["sales", "orders", "ads", "team"] as const;
export type WallTab = (typeof WALL_TABS)[number];
export const WALL_TAB_LABEL: Record<WallTab, string> = { sales: "Sales", orders: "Orders", ads: "Ads", team: "Team" };

export const nextTab = (t: WallTab): WallTab => WALL_TABS[(WALL_TABS.indexOf(t) + 1) % WALL_TABS.length];

export interface WallFacts {
  /** last 14 days of sales (RM) */
  days: number[];
  today: number;
  orders: number | null;
  mtd: number;
  target?: number | null;
  toShip: number;
  urgent: number;
  adsBalance?: number | null;
  adsToday?: number | null;
  working: number;
  staff: number;
  approvals: number;
}

export interface WallPanel {
  title: string;
  big: string;
  sub: string;
  bars?: number[];
  rows: [string, string][];
  tone?: "ok" | "warn" | "bad";
}

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;

export function wallPanel(tab: WallTab, f: WallFacts): WallPanel {
  if (tab === "sales") {
    const pct = f.target ? Math.round((f.mtd / f.target) * 100) : null;
    return {
      title: "Sales today",
      big: RM(f.today),
      sub: "last 14 days",
      bars: f.days.slice(-14),
      rows: [["Month to date", RM(f.mtd)], ["Monthly goal", pct != null ? `${pct}%` : "not set"]],
      tone: pct != null && pct >= 100 ? "ok" : undefined,
    };
  }
  if (tab === "orders") {
    return {
      title: "To ship",
      big: String(f.toShip),
      sub: f.urgent ? `${f.urgent} must go out today` : "nothing urgent",
      rows: [["Orders today", f.orders != null ? String(f.orders) : "—"], ["Urgent", String(f.urgent)]],
      tone: f.urgent ? "bad" : "ok",
    };
  }
  if (tab === "ads") {
    const low = f.adsBalance != null && f.adsBalance < 30;
    return {
      title: "Shopee Ads balance",
      big: f.adsBalance != null ? RM(f.adsBalance) : "—",
      sub: f.adsBalance == null ? "connect Shopee Ads to see it" : low ? "top up soon" : "enough for today",
      rows: f.adsToday != null ? [["Spent today", RM(f.adsToday)]] : [],
      tone: low ? "warn" : "ok",
    };
  }
  return {
    title: "Team",
    big: `${f.working}/${f.staff}`,
    sub: "working right now",
    rows: [["Waiting for you", String(f.approvals)]],
    tone: f.approvals ? "warn" : "ok",
  };
}
