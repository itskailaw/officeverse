// Keeps the 3D office smooth: when the frame rate dips, sharpness and effects step down for a
// while, and come back once it's smooth again. Pure helpers (tested) plus a tiny store.

import { create } from "zustand";

/** Sharpness (device pixel ratio) for a performance factor 0..1 between the level's min and max. */
export function dprFor(factor: number, min: number, max: number) {
  const f = Math.min(1, Math.max(0, Number.isFinite(factor) ? factor : 1));
  // steps of 0.25 so it doesn't resize the canvas on every little wobble
  return Math.max(min, Math.round((min + (max - min) * f) * 4) / 4);
}

/** Below this factor the extras (glow, tilt-shift, every-frame shadows) pause. */
export const LITE_BELOW = 0.45;
export const isLite = (factor: number) => factor < LITE_BELOW;

export const useSmooth = create<{ factor: number; lite: boolean; set: (factor: number) => void }>((set) => ({
  factor: 1,
  lite: false,
  set: (factor) => set({ factor, lite: isLite(factor) }),
}));
