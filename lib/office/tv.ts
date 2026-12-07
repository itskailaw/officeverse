// TV mode camera shots: a wide orbit of the campus, then a slow pass over the main rooms.
// Pure, unit-tested.

import type { Room } from "../data/types.ts";

export interface TvShot {
  room: string;
  x: number;
  z: number;
  /** orbit radius and camera height */
  r: number;
  h: number;
  /** start angle and how far it turns during the shot (radians) */
  angle: number;
  sweep: number;
}

const FEATURED = ["wgs", "warehouse", "atrium", "ceo", "game", "marketing", "kopitiam", "boardroom"];

export function tvShots(rooms: Room[], w: number, d: number): TvShot[] {
  const wide: TvShot = { room: "campus", x: w / 2, z: d / 2, r: 62, h: 42, angle: 0.35, sweep: 0.35 };
  const out: TvShot[] = [];
  FEATURED.forEach((id, i) => {
    const r = rooms.find((x) => x.id === id);
    if (!r) return;
    const size = Math.max(r.x1 - r.x0, r.z1 - r.z0);
    if (i % 3 === 0) out.push({ ...wide, angle: wide.angle + i * 0.4 });
    out.push({ room: id, x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, r: Math.max(11, size * 1.15), h: Math.max(8, size * 0.8), angle: 0.6 + i * 0.7, sweep: 0.28 });
  });
  return out.length ? out : [wide];
}
