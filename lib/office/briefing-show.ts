// The morning briefing show: Sophia (Executive Assistant) presents a few slides at the Atrium
// stage — what she says, and what's on the slide. Pure, unit-tested.

import type { StandupFacts } from "./standup.ts";

export interface Slide {
  kicker: string;
  title: string;
  big?: string;
  points?: string[];
  /** what Sophia says (spoken + subtitles) */
  say: string;
  tone?: "ok" | "warn" | "bad";
}

const rm = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function briefingSlides(f: StandupFacts, ctx: { ceoName: string; date: string; weather?: string | null; approvals: number; topTasks: string[] }): Slide[] {
  const out: Slide[] = [];
  const hello = ctx.ceoName && ctx.ceoName !== "CEO" ? ctx.ceoName : "boss";
  out.push({
    kicker: "Morning briefing",
    title: ctx.date,
    big: ctx.weather ?? undefined,
    say: `Good morning ${hello}! Here's your briefing for ${ctx.date}.${ctx.weather ? ` Outside it's ${ctx.weather}.` : ""}`,
  });
  if (f.sales) {
    const { yesterdayOrders: yo, yesterdayRevenue: yr, todayOrders: o, todayRevenue: r } = f.sales;
    out.push({
      kicker: "Sales",
      title: "Yesterday",
      big: rm(yr),
      points: [`${plural(yo, "order")} yesterday`, `${plural(o, "order")} so far today — ${rm(r)}`],
      say: yo ? `Yesterday we made ${rm(yr)} from ${plural(yo, "order")}. Today we're at ${plural(o, "order")} so far.` : `Yesterday was quiet. Today we're at ${plural(o, "order")} so far.`,
    });
  }
  if (f.pack) {
    const { total, urgent } = f.pack;
    out.push({
      kicker: "Shipping",
      title: "Parcels to ship",
      big: String(total),
      points: urgent ? [`${urgent} must go out today`] : ["Nothing urgent"],
      say: !total ? "All parcels are out, nothing waiting to ship." : urgent ? `${plural(total, "parcel")} to ship, and ${urgent} must go out today.` : `${plural(total, "parcel")} to ship, nothing urgent.`,
      tone: urgent ? "bad" : "ok",
    });
  }
  const watch: string[] = [];
  if (f.lowStock) watch.push(`${plural(f.lowStock, "product")} running low on stock`);
  if (f.adsBalance != null && f.adsBalance < 50) watch.push(`Shopee Ads balance ${rm(f.adsBalance)}`);
  if (f.returnsOpen) watch.push(plural(f.returnsOpen, "open return"));
  if (f.artides?.overdue) watch.push(`Artides: ${plural(f.artides.overdue, "overdue milestone")}`);
  if (f.amare?.overdue) watch.push(`Amare: ${plural(f.amare.overdue, "overdue job")}`);
  if (ctx.approvals || watch.length) {
    out.push({
      kicker: "Needs you",
      title: ctx.approvals ? plural(ctx.approvals, "approval") + " waiting" : "Keep an eye on",
      points: watch.slice(0, 4),
      say: [ctx.approvals ? `You have ${plural(ctx.approvals, "approval")} waiting.` : "", watch.length ? `Also watch: ${watch.slice(0, 3).join(", ")}.` : ""].filter(Boolean).join(" "),
      tone: "warn",
    });
  }
  if (ctx.topTasks.length) {
    out.push({
      kicker: "Today",
      title: "The team is working on",
      points: ctx.topTasks.slice(0, 4),
      say: `The team is working on ${ctx.topTasks.slice(0, 2).join(", and ")}${ctx.topTasks.length > 2 ? ", and more" : ""}.`,
    });
  }
  out.push({ kicker: "That's all", title: "Have a great day! ☀️", say: "That's all for this morning. Have a great day!" });
  return out;
}
