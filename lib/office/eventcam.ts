"use client";

import { create } from "zustand";

/** Picture-in-picture "event camera": a live corner view of where something just happened. */
export interface CamEvent {
  id: number;
  x: number;
  z: number;
  label: string;
  until: number;
}
let n = 0;
export const useEventCam = create<{ ev: CamEvent | null; show(x: number, z: number, label: string, ms?: number): void; close(): void }>((set) => ({
  ev: null,
  show: (x, z, label, ms = 9000) => set({ ev: { id: ++n, x, z, label, until: Date.now() + ms } }),
  close: () => set({ ev: null }),
}));
