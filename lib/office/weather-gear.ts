// What staff wear for the weather. Pure, unit-tested.
//  - umbrella: raining and they're outdoors (atrium, garden, or outside the building)
//  - cardigan: a cool day (24°C or less) or rain — the air-con feels cold

import { ROOMS, roomAt, OFFICE_W, OFFICE_D } from "./layout.ts";

export const OUTDOOR_ROOMS = new Set(["atrium", "garden"]);

export function isOutdoors(x: number, z: number): boolean {
  if (x < 0 || z < 0 || x > OFFICE_W || z > OFFICE_D) return true;
  const r = roomAt(ROOMS, x, z);
  return !r || OUTDOOR_ROOMS.has(r.id);
}

export function needsUmbrella(raining: boolean, x: number, z: number, sitting = false): boolean {
  return raining && !sitting && isOutdoors(x, z);
}

export function wearsCardigan(w: { temp: number; raining: boolean } | null | undefined): boolean {
  if (!w) return false;
  return w.raining || w.temp <= 24;
}
