"use client";

// Tracks what the CEO does (walks, tours, calls, TV mode, approvals…) and unlocks achievements.

import { useEffect } from "react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { ACHIEVEMENTS, newAchievements, noteOpen, type CeoStats } from "@/lib/office/achievements";
import { klHourNow } from "@/lib/office/lighting";

type Counter = "walks" | "tours" | "calls" | "tvs" | "shares" | "approvals" | "standups" | "koi";

const NO_IDS: string[] = [];

/** Count one more of something the CEO did. */
export function bumpStat(key: Counter, by = 1) {
  const o = useOffice.getState();
  const s: CeoStats = o.settings.ceoStats ?? {};
  o.updateSettings({ ceoStats: { ...s, [key]: (s[key] ?? 0) + by } });
}

export function useAchievements() {
  const stats = useOffice((s) => s.settings.ceoStats);
  const have = useOffice((s) => s.settings.achievements) ?? NO_IDS;

  // the day you opened the office (streaks, early bird, night owl)
  useEffect(() => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
    const o = useOffice.getState();
    const next = noteOpen(o.settings.ceoStats ?? {}, today, Math.floor(klHourNow()));
    const cur = o.settings.ceoStats ?? {};
    if (JSON.stringify(next) !== JSON.stringify(cur)) o.updateSettings({ ceoStats: next });
  }, []);

  // things you start from the HUD
  useEffect(
    () =>
      useUI.subscribe((s, p) => {
        if (s.firstPerson && !p.firstPerson) bumpStat("walks");
        if (s.tour && !p.tour) bumpStat("tours");
        if (s.tv && !p.tv) bumpStat("tvs");
        if (s.callWith && s.callWith !== p.callWith) bumpStat("calls");
        if (s.snapCard && !p.snapCard) bumpStat("shares");
      }),
    [],
  );

  // approvals you decided
  useEffect(
    () =>
      useOffice.subscribe((s, p) => {
        if (s.approvals === p.approvals) return;
        const decided = (list: typeof s.approvals) => list.filter((a) => a.status !== "pending").length;
        const d = decided(s.approvals) - decided(p.approvals);
        if (d > 0) bumpStat("approvals", d);
      }),
    [],
  );

  // unlock
  useEffect(() => {
    if (!stats) return;
    const fresh = newAchievements(stats, have);
    if (!fresh.length) return;
    useOffice.getState().updateSettings({ achievements: [...have, ...fresh] });
    for (const id of fresh) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) useUI.getState().toast("success", `🏅 Achievement unlocked: ${a.emoji} ${a.name}`);
    }
  }, [stats, have]);
}
