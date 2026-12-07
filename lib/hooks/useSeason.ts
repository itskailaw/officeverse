"use client";

// Seasonal interface theme: the glass HUD picks up festive colours and an ornament while
// decorations are up (CNY, Raya, Deepavali, Merdeka, Christmas). ?season=cny previews one.

import { useEffect, useMemo } from "react";
import { decorTheme, type DecorTheme } from "@/lib/office/festive";
import { useOffice } from "@/lib/store/office-store";

export const SEASON_META: Record<DecorTheme, { emoji: string; label: string }> = {
  cny: { emoji: "🧧", label: "Chinese New Year" },
  raya: { emoji: "🌙", label: "Hari Raya" },
  deepavali: { emoji: "🪔", label: "Deepavali" },
  merdeka: { emoji: "🇲🇾", label: "Merdeka" },
  christmas: { emoji: "🎄", label: "Christmas" },
};

export function useSeason(): DecorTheme | null {
  const on = useOffice((s) => s.settings.seasonalUI ?? true);
  return useMemo(() => {
    if (!on) return null;
    const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("season") : null;
    if (q && q in SEASON_META) return q as DecorTheme;
    return decorTheme();
  }, [on]);
}

/** Puts data-season on <html> so the CSS can tint the HUD. */
export function useSeasonAttr() {
  const season = useSeason();
  useEffect(() => {
    const el = document.documentElement;
    if (season) el.dataset.season = season;
    else delete el.dataset.season;
  }, [season]);
}
