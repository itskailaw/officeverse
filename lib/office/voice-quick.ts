// Instant spoken answers for the everyday questions (sales, parcels, urgent orders, ads balance,
// approvals) straight from the numbers: no AI needed, so Siri answers in a second.
// Anything else goes to the right staff member. Pure: tested in tests/voice-quick.test.ts.

export interface VoiceFacts {
  today: { revenue: number; orders: number } | null;
  yesterday?: { revenue: number; orders: number } | null;
  monthToDate?: { revenue: number; orders: number } | null;
  target?: number | null;
  toPack?: { readyToShip: number; processed: number; urgent: number } | null;
  adsBalance?: number | null;
  approvals?: number | null;
}

const rm = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Lower-case, no punctuation, Malay synonyms folded in. */
export function normalize(q: string) {
  return ` ${q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim()} `;
}

const has = (t: string, ...words: string[]) => words.some((w) => t.includes(` ${w} `) || t.includes(` ${w}`));

/** The kind of everyday question this is, or null to ask a staff member. */
export function quickIntent(q: string): "sales" | "month" | "parcels" | "urgent" | "ads" | "approvals" | null {
  const t = normalize(q);
  // questions for a named person or asking for ideas/writing go to staff
  if (has(t, "idea", "ideas", "write", "draft", "plan", "why", "should", "suggest", "campaign", "ask")) return null;
  if (has(t, "urgent", "late", "overdue", "ship today", "must go", "segera")) return "urgent";
  if (has(t, "parcel", "parcels", "pack", "packing", "ship", "to ship", "bungkus", "hantar", "pesanan")) return "parcels";
  if (has(t, "approval", "approvals", "approve", "pending", "waiting for me", "kelulusan")) return "approvals";
  if (has(t, "ad balance", "ads balance", "ad credit", "ads credit", "ads wallet", "iklan")) return "ads";
  if (has(t, "this month", "month to date", "monthly", "bulan ini", "target")) return "month";
  if (has(t, "sales", "sell", "sold", "revenue", "orders", "jualan", "how much", "berapa")) return "sales";
  return null;
}

/** A short spoken answer, or null when the numbers can't answer it. */
export function quickAnswer(q: string, f: VoiceFacts): string | null {
  const intent = quickIntent(q);
  if (!intent) return null;
  if (intent === "approvals") {
    if (f.approvals == null) return null;
    return f.approvals ? `You have ${plural(f.approvals, "approval")} waiting. Open OfficeVerse or Telegram to decide.` : "Nothing is waiting for your approval. All clear.";
  }
  if (intent === "ads") {
    if (f.adsBalance == null) return "I don't have the Shopee ads balance yet. It updates after the next sync.";
    return `Your Shopee ads balance is ${rm(f.adsBalance)}.${f.adsBalance < 50 ? " That's low, top it up soon." : ""}`;
  }
  if (intent === "parcels" || intent === "urgent") {
    if (!f.toPack) return null;
    const { readyToShip, processed, urgent } = f.toPack;
    const total = readyToShip + processed;
    if (intent === "urgent") return urgent ? `${plural(urgent, "parcel")} must go out today.` : "No urgent parcels. Nothing is due today.";
    if (!total) return "No parcels waiting. Everything is shipped.";
    return `${plural(total, "parcel")} to pack: ${readyToShip} still to arrange and ${processed} ready to ship.${urgent ? ` ${urgent} must go out today.` : ""}`;
  }
  if (intent === "month") {
    if (!f.monthToDate) return null;
    const pct = f.target ? Math.round((f.monthToDate.revenue / f.target) * 100) : null;
    return `This month so far: ${rm(f.monthToDate.revenue)} from ${plural(f.monthToDate.orders, "order")}.${pct != null ? ` That's ${pct}% of your target.` : ""}`;
  }
  if (!f.today) return null;
  const y = f.yesterday;
  const vs = y && y.revenue > 0 ? ` Yesterday was ${rm(y.revenue)}.` : "";
  return f.today.orders ? `Today you've sold ${rm(f.today.revenue)} from ${plural(f.today.orders, "order")}.${vs}` : `No sales yet today.${vs}`;
}

/** Plain text for Siri to read: no markdown, links, tables or emoji. */
export function spoken(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\|.*\|/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>~]+/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 900);
}
