// Share card text: what goes on the picture under the office view. Pure, unit-tested.

export interface ShareFacts {
  salesToday?: number | null;
  ordersToday?: number | null;
  mtd?: number | null;
  target?: number | null;
  parcelsShipped?: number | null;
  /** hide RM amounts (only counts and % shown) */
  private?: boolean;
}

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;

export function shareCardStats(f: ShareFacts): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  if (f.salesToday != null && !f.private) out.push({ label: "Sales today", value: RM(f.salesToday) });
  if (f.ordersToday != null) out.push({ label: "Orders today", value: f.ordersToday.toLocaleString("en-MY") });
  if (f.mtd != null && f.target) out.push({ label: "Monthly goal", value: `${Math.round((f.mtd / f.target) * 100)}%` });
  else if (f.mtd != null && !f.private) out.push({ label: "This month", value: RM(f.mtd) });
  if (f.parcelsShipped != null && out.length < 3) out.push({ label: "Parcels out", value: f.parcelsShipped.toLocaleString("en-MY") });
  return out.slice(0, 3);
}

export function shareCardHeadline(f: ShareFacts): string {
  if (f.mtd != null && f.target && f.mtd >= f.target) return "Monthly goal smashed! 🎉";
  if (f.ordersToday != null && f.ordersToday >= 100) return "Busy day at the office! 📦";
  return "A day at the office";
}
