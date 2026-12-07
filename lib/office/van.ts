"use client";

import { create } from "zustand";
import { useEventCam } from "./eventcam";

/** The warehouse van's delivery run: parked → out (drives away with the parcels) → back. */
export interface VanTrip {
  phase: "parked" | "out" | "back";
  /** Date.now() when the current phase started */
  at: number;
  doorOpen: boolean;
  /** start a run (ignored while one is on) */
  depart(): void;
  set(p: Partial<Pick<VanTrip, "phase" | "at" | "doorOpen">>): void;
}

export const useVanTrip = create<VanTrip>((set, get) => ({
  phase: "parked",
  at: 0,
  doorOpen: false,
  depart: () => {
    if (get().phase !== "parked") return;
    set({ phase: "out", at: Date.now(), doorOpen: true });
    useEventCam.getState().show(36, 1, "Parcels leaving for the courier 🚚");
  },
  set: (p) => set(p),
}));
