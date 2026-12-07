// Day replay: a compact recording of where everyone was through the day (one frame a minute),
// so the CEO can scrub back and watch the office. Pure, unit-tested.

export interface ReplayFrame {
  /** minutes since local midnight */
  m: number;
  /** id → [x, z] rounded to 0.1 m */
  p: Record<string, [number, number]>;
}

export interface ReplayDay {
  day: string;
  frames: ReplayFrame[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Add (or replace) this minute's frame. A new day starts a new recording. */
export function record(rec: ReplayDay | null, day: string, minute: number, agents: { id: string; x: number; z: number }[]): ReplayDay {
  const base = rec && rec.day === day ? rec : { day, frames: [] };
  const p: Record<string, [number, number]> = {};
  for (const a of agents) p[a.id] = [r1(a.x), r1(a.z)];
  const frames = base.frames.filter((f) => f.m !== minute);
  frames.push({ m: minute, p });
  frames.sort((a, b) => a.m - b.m);
  return { day, frames: frames.slice(-24 * 60) };
}

/** Everyone's position at a moment (minutes, may be fractional), blending the two nearest frames. */
export function poseAt(rec: ReplayDay, minute: number): Record<string, [number, number]> {
  const fs = rec.frames;
  if (!fs.length) return {};
  if (minute <= fs[0].m) return fs[0].p;
  if (minute >= fs[fs.length - 1].m) return fs[fs.length - 1].p;
  let i = 0;
  while (i < fs.length - 1 && fs[i + 1].m < minute) i++;
  const a = fs[i];
  const b = fs[i + 1];
  // big gaps (app was closed): hold the earlier frame rather than sliding through walls
  if (b.m - a.m > 5) return a.p;
  const k = (minute - a.m) / (b.m - a.m);
  const out: Record<string, [number, number]> = {};
  for (const id of Object.keys(a.p)) {
    const q = b.p[id];
    const [x0, z0] = a.p[id];
    out[id] = q ? [x0 + (q[0] - x0) * k, z0 + (q[1] - z0) * k] : [x0, z0];
  }
  return out;
}

export const clockOf = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  const mm = Math.floor(m % 60);
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
