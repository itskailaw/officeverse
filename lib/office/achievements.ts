// CEO achievements: little badges for using OfficeVerse well. Pure, unit-tested.

export interface CeoStats {
  /** days OfficeVerse was opened (YYYY-MM-DD, Malaysia time), most recent last, max 60 */
  days?: string[];
  walks?: number;
  tours?: number;
  calls?: number;
  tvs?: number;
  shares?: number;
  approvals?: number;
  standups?: number;
  koi?: number;
  /** latest hour (0-23) the office was opened */
  lateOpen?: boolean;
  earlyOpen?: boolean;
}

export interface Achievement {
  id: string;
  emoji: string;
  name: string;
  how: string;
}

export const ACHIEVEMENTS: (Achievement & { done: (s: CeoStats) => boolean; progress?: (s: CeoStats) => [number, number] })[] = [
  { id: "first-steps", emoji: "👣", name: "First steps", how: "Walk around the office in walk mode", done: (s) => (s.walks ?? 0) >= 1 },
  { id: "tour-guide", emoji: "🎥", name: "Tour guide", how: "Take the guided tour", done: (s) => (s.tours ?? 0) >= 1 },
  { id: "face-time", emoji: "📹", name: "Face time", how: "Video call a staff member", done: (s) => (s.calls ?? 0) >= 1 },
  { id: "open-door", emoji: "🚪", name: "Open-door boss", how: "Video call staff 10 times", done: (s) => (s.calls ?? 0) >= 10, progress: (s) => [Math.min(10, s.calls ?? 0), 10] },
  { id: "on-air", emoji: "📺", name: "On air", how: "Put the office on TV mode", done: (s) => (s.tvs ?? 0) >= 1 },
  { id: "proud", emoji: "🖼️", name: "Proud owner", how: "Make a share card", done: (s) => (s.shares ?? 0) >= 1 },
  { id: "decider", emoji: "✅", name: "Decider", how: "Approve or reject 25 requests", done: (s) => (s.approvals ?? 0) >= 25, progress: (s) => [Math.min(25, s.approvals ?? 0), 25] },
  { id: "huddle", emoji: "☀️", name: "Huddle up", how: "Run 5 morning stand-ups", done: (s) => (s.standups ?? 0) >= 5, progress: (s) => [Math.min(5, s.standups ?? 0), 5] },
  { id: "koi", emoji: "🐟", name: "Koi keeper", how: "Feed the koi 10 times", done: (s) => (s.koi ?? 0) >= 10, progress: (s) => [Math.min(10, s.koi ?? 0), 10] },
  { id: "early-bird", emoji: "🌅", name: "Early bird", how: "Open the office before 7 am", done: (s) => !!s.earlyOpen },
  { id: "night-owl", emoji: "🦉", name: "Night owl", how: "Open the office after midnight", done: (s) => !!s.lateOpen },
  { id: "streak-7", emoji: "🔥", name: "On a roll", how: "Open the office 7 days in a row", done: (s) => streak(s.days ?? []) >= 7, progress: (s) => [Math.min(7, streak(s.days ?? [])), 7] },
  { id: "streak-30", emoji: "🏆", name: "Never miss a day", how: "Open the office 30 days in a row", done: (s) => streak(s.days ?? []) >= 30, progress: (s) => [Math.min(30, streak(s.days ?? [])), 30] },
];

/** Consecutive days up to the most recent one in the list. */
export function streak(days: string[]): number {
  if (!days.length) return 0;
  const set = new Set(days);
  let n = 0;
  let d = new Date(`${[...days].sort().at(-1)}T12:00:00Z`);
  while (set.has(d.toISOString().slice(0, 10))) {
    n++;
    d = new Date(d.getTime() - 86400000);
  }
  return n;
}

/** Record that the office was opened today at this hour (Malaysia time). */
export function noteOpen(s: CeoStats, today: string, hour: number): CeoStats {
  const days = (s.days ?? []).includes(today) ? (s.days ?? []) : [...(s.days ?? []), today].slice(-60);
  return { ...s, days, earlyOpen: s.earlyOpen || (hour >= 4 && hour < 7), lateOpen: s.lateOpen || hour < 4 };
}

/** Achievement ids earned with these stats that aren't in `have` yet. */
export function newAchievements(s: CeoStats, have: string[]): string[] {
  return ACHIEVEMENTS.filter((a) => !have.includes(a.id) && a.done(s)).map((a) => a.id);
}
