"use client";

import { create } from "zustand";
import { nextTab, type WallTab } from "./wall-screen";

/** Which page each wall TV is showing. */
export const useWallTab = create<{ tabs: Record<string, WallTab>; cycle(id: string): WallTab }>((set, get) => ({
  tabs: {},
  cycle(id) {
    const t = nextTab(get().tabs[id] ?? "sales");
    set({ tabs: { ...get().tabs, [id]: t } });
    return t;
  },
}));

/** Wall TVs that show the live dashboard. */
export const WALL_SCREENS = new Set(["meet-screen", "fin-chart"]);
