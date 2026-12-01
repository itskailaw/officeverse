/**
 * Daily stand-up lines and proactive staff visits, worked out from the live business figures.
 * Pure functions (no React, no store) so they can be unit-tested.
 */

export interface StandupFacts {
  sales?: { todayOrders: number; todayRevenue: number; yesterdayOrders: number; yesterdayRevenue: number } | null;
  pack?: { total: number; toProcess: number; urgent: number } | null;
  cancelledToday?: number;
  returnsOpen?: number;
  lowStock?: number;
  adsBalance?: number | null;
  /** estimated profit margin, percent */
  margin?: number | null;
  artides?: { activeProjects: number; overdue: number; installsThisWeek: number; quotesPending: number } | null;
  amare?: { jobsInProgress: number; dueThisWeek: number; overdue: number; qaPending: number } | null;
  /** open tasks: employeeId → titles */
  tasks?: Record<string, string[]>;
  /** pending approvals: employeeId → summaries */
  approvals?: Record<string, string[]>;
}

export interface Line {
  id: string;
  text: string;
}

const rm = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** Who speaks first at the stand-up (others with something to say follow). */
const ORDER = ["emp-ops", "emp-orders", "emp-inv", "emp-cs", "emp-ads", "emp-fin", "emp-pc", "emp-quote", "emp-translator", "emp-lqa", "emp-it", "emp-ea"];

/**
 * One line each for the stand-up, from the people present. Role-based lines come from the live figures;
 * anyone else with open work says what they're on. At most `max` speakers.
 */
export function standupLines(f: StandupFacts, present: string[], max = 8): Line[] {
  const here = new Set(present);
  const said = new Map<string, string>();
  const say = (id: string, text: string | null | undefined) => {
    if (text && here.has(id) && !said.has(id)) said.set(id, text);
  };

  if (f.sales) {
    const { todayOrders: o, todayRevenue: r, yesterdayOrders: yo, yesterdayRevenue: yr } = f.sales;
    say("emp-ops", o ? `${plural(o, "order")} so far today, ${rm(r)}${yr ? ` (yesterday ${rm(yr)})` : ""}.` : yo ? `Quiet start — yesterday we did ${plural(yo, "order")}, ${rm(yr)}.` : "No orders yet today. Let's get the first one!");
  }
  if (f.pack) {
    const { total, toProcess, urgent } = f.pack;
    say("emp-orders", !total ? "All parcels are out — nothing waiting to ship 🙌" : urgent ? `${plural(total, "parcel")} to ship, ${urgent} must go out today ⚠️` : `${plural(total, "parcel")} to ship${toProcess ? `, ${toProcess} still to arrange` : ""}.`);
  }
  if (f.lowStock != null) say("emp-inv", f.lowStock ? `${plural(f.lowStock, "item")} running low — I'll prepare a restock list.` : "Stock levels look healthy.");
  if (f.returnsOpen != null || f.cancelledToday != null) {
    const r = f.returnsOpen ?? 0;
    const c = f.cancelledToday ?? 0;
    say("emp-cs", r || c ? [r && `${plural(r, "open return")}`, c && `${plural(c, "cancellation")} today`].filter(Boolean).join(", ") + ". On it." : "No open returns. Buyers are happy 😊");
  }
  if (f.adsBalance != null) say("emp-ads", f.adsBalance < 50 ? `Ad balance is down to ${rm(f.adsBalance)} — needs a top-up soon.` : `Ads running, balance ${rm(f.adsBalance)}.`);
  if (f.margin != null) say("emp-fin", `Profit margin this month is about ${Math.round(f.margin)}%${f.margin < 20 ? " — let's review prices." : "."}`);
  if (f.artides) {
    const a = f.artides;
    say("emp-pc", a.overdue ? `${plural(a.overdue, "milestone")} overdue on Artides projects — chasing them today.` : a.installsThisWeek ? `${plural(a.installsThisWeek, "install")} this week, ${plural(a.activeProjects, "active project")}.` : a.activeProjects ? `${plural(a.activeProjects, "active project")}, all on track.` : null);
    say("emp-quote", a.quotesPending ? `${plural(a.quotesPending, "quotation")} waiting on clients.` : null);
  }
  if (f.amare) {
    const m = f.amare;
    say("emp-translator", m.overdue ? `${plural(m.overdue, "job")} overdue — finishing first thing.` : m.jobsInProgress ? `${plural(m.jobsInProgress, "job")} in progress, ${m.dueThisWeek} due this week.` : null);
    say("emp-lqa", m.qaPending ? `${plural(m.qaPending, "job")} waiting for QA.` : null);
  }
  for (const [id, list] of Object.entries(f.approvals ?? {})) if (list.length) say(id, `I need your OK on: ${list[0]}${list.length > 1 ? ` (+${list.length - 1} more)` : ""}.`);
  for (const [id, list] of Object.entries(f.tasks ?? {})) if (list.length) say(id, `Working on “${list[0]}”${list.length > 1 ? ` and ${list.length - 1} more` : ""}.`);

  const rank = (id: string) => {
    const i = ORDER.indexOf(id);
    return i < 0 ? ORDER.length : i;
  };
  return [...said.entries()]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .slice(0, max)
    .map(([id, text]) => ({ id, text }));
}

export interface Visit {
  /** what it's about; one visit per key per cooldown */
  key: string;
  id: string;
  text: string;
  /** the button on the visit card */
  action: "labels" | "approvals" | "stock" | "ads";
}

/** Things worth walking over to the CEO for, most urgent first. */
export function visitReasons(f: StandupFacts, present: string[]): Visit[] {
  const here = new Set(present);
  const out: Visit[] = [];
  if (f.pack?.urgent) out.push({ key: `urgent:${f.pack.urgent}`, id: "emp-orders", text: `Boss, ${plural(f.pack.urgent, "parcel")} must ship today — can you print the labels?`, action: "labels" });
  for (const [id, list] of Object.entries(f.approvals ?? {})) if (list.length) out.push({ key: `approval:${id}:${list.length}`, id, text: `Sorry to disturb — I need your approval: ${list[0]}`, action: "approvals" });
  if (f.lowStock) out.push({ key: `stock:${f.lowStock}`, id: "emp-inv", text: `${plural(f.lowStock, "item")} running low. Shall I prepare a restock?`, action: "stock" });
  if (f.adsBalance != null && f.adsBalance < 20) out.push({ key: "ads-low", id: "emp-ads", text: `Ad balance is only ${rm(f.adsBalance)} — ads may stop soon.`, action: "ads" });
  return out.filter((v) => here.has(v.id));
}

/**
 * The next visit to make, or null: nothing within `gapMs` of the last visit,
 * and the same reason (key) not again within `cooldownMs`.
 */
export function pickVisit(reasons: Visit[], last: { at: number; keys: Record<string, number> }, now: number, gapMs = 10 * 60_000, cooldownMs = 60 * 60_000): Visit | null {
  if (now - last.at < gapMs) return null;
  return reasons.find((r) => now - (last.keys[r.key] ?? -Infinity) >= cooldownMs) ?? null;
}

/** Stand-up window: from the set time for 3 hours (so opening the office in the evening doesn't start one). */
export function inStandupWindow(clock: string, start = "09:30") {
  const [h, m] = start.split(":").map(Number);
  const end = `${String(Math.min(23, (h || 9) + 3)).padStart(2, "0")}:${String(m || 0).padStart(2, "0")}`;
  return clock >= start && clock < end;
}
