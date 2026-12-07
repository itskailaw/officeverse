/** Which rooms glow red / amber / green on the floor, from the live figures (pure — unit-tested). */

export type Glow = "red" | "amber" | "green";

export interface RoomFacts {
  pack?: { toProcess: number; urgent: number } | null;
  lowStock?: number;
  approvals?: number;
  margin?: number | null;
  adsBalance?: number | null;
  artides?: { overdue: number; followUps: number } | null;
  amare?: { overdue: number; dueSoon: number } | null;
}

export function roomStatus(f: RoomFacts): Record<string, Glow> {
  const out: Record<string, Glow> = {};
  if (f.pack) {
    const g: Glow = f.pack.urgent > 0 ? "red" : f.pack.toProcess > 0 || (f.lowStock ?? 0) > 0 ? "amber" : "green";
    out.wgs = g;
    out.warehouse = g;
  }
  if (f.artides) out.artides = f.artides.overdue > 0 ? "red" : f.artides.followUps > 0 ? "amber" : "green";
  if (f.amare) out.amare = f.amare.overdue > 0 ? "red" : f.amare.dueSoon > 0 ? "amber" : "green";
  if (f.margin != null) out.finance = f.margin < 10 ? "red" : f.margin < 20 ? "amber" : "green";
  if (f.adsBalance != null) out.marketing = f.adsBalance < 10 ? "red" : f.adsBalance < 30 ? "amber" : "green";
  if (f.approvals) out.ceo = "amber";
  return out;
}

/** How full the sales tower is (0..1) and whether the target is hit. */
export function towerFill(monthToDate: number, target: number) {
  if (!(target > 0)) return { fill: 0, hit: false };
  return { fill: Math.max(0, Math.min(1, monthToDate / target)), hit: monthToDate >= target };
}
