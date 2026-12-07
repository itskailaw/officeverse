"use client";

// Day replay: the office records where everyone is every 2 minutes (kept in this browser, today
// only). Open the replay bar and drag the slider to watch the day again; ✕ returns to live.

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { create } from "zustand";
import { Pause, Play, X } from "lucide-react";
import { getSim } from "@/lib/office/runtime";
import { useOffice } from "@/lib/store/office-store";
import { clockOf, poseAt, record, type ReplayDay } from "@/lib/office/replay";

const KEY = "ov:replay";
const EVERY_MS = 2 * 60_000;

const klDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
const klMinute = (d = new Date()) => {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d).split(":").map(Number);
  return h * 60 + m;
};

function load(): ReplayDay | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? "null") as ReplayDay | null;
    return r && r.day === klDay() ? r : null;
  } catch {
    return null;
  }
}

type Saved = Record<string, Record<string, unknown>>;
export const useReplay = create<{ on: boolean; minute: number; playing: boolean; rec: ReplayDay | null; saved: Saved | null; set: (p: Partial<{ on: boolean; minute: number; playing: boolean; rec: ReplayDay | null; saved: Saved | null }>) => void }>((set) => ({
  on: false,
  minute: 0,
  playing: false,
  rec: null,
  saved: null,
  set: (p) => set(p),
}));

/** Start watching the day (saves where everyone is now, to put them back after). */
export function openReplay() {
  const rec = load();
  if (!rec || rec.frames.length < 2) return false;
  const saved: Saved = {};
  for (const [id, a] of getSim().agents) saved[id] = { ...(a as unknown as Record<string, unknown>) };
  useReplay.getState().set({ on: true, rec, saved, minute: rec.frames[0].m, playing: true });
  return true;
}

export function closeReplay() {
  const { saved } = useReplay.getState();
  if (saved) for (const [id, a] of getSim().agents) if (saved[id]) Object.assign(a, saved[id]);
  useReplay.getState().set({ on: false, playing: false, saved: null });
}

/** Records a frame every 2 minutes while the office is open. */
export function useReplayRecorder() {
  useEffect(() => {
    const snap = () => {
      if (useReplay.getState().on) return;
      const agents = [...getSim().agents.values()].map((a) => ({ id: a.id, x: a.x, z: a.z }));
      if (!agents.length) return;
      const next = record(load(), klDay(), klMinute(), agents);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
    };
    const first = window.setTimeout(snap, 15_000);
    const id = window.setInterval(snap, EVERY_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
}

/** Inside the 3D scene: places everyone where they were at the chosen minute. */
export function ReplayDriver() {
  const last = useRef<Record<string, [number, number]>>({});
  useFrame((_, dt) => {
    const r = useReplay.getState();
    if (!r.on || !r.rec) return;
    if (r.playing) {
      const end = r.rec.frames[r.rec.frames.length - 1].m;
      const m = Math.min(end, r.minute + dt * 4); // 4 office minutes a second
      r.set({ minute: m, playing: m < end });
    }
    const pose = poseAt(r.rec, r.minute);
    for (const [id, a] of getSim().agents) {
      const p = pose[id];
      if (!p) continue;
      const prev = last.current[id];
      if (prev) {
        const dx = p[0] - prev[0];
        const dz = p[1] - prev[1];
        if (dx * dx + dz * dz > 1e-5) a.heading = Math.atan2(dx, dz);
      }
      a.x = p[0];
      a.z = p[1];
      a.pose = "stand";
      a.path = [];
      last.current[id] = p;
    }
  });
  return null;
}

/** The replay slider with the day's events as ticks. */
export function ReplayBar() {
  const { on, minute, playing, rec } = useReplay();
  const notes = useOffice((s) => s.notifications);
  const marks = useMemo(() => {
    if (!rec) return [];
    const day = rec.day;
    return notes
      .filter((n) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date(n.createdAt)) === day)
      .map((n) => ({ m: klMinute(new Date(n.createdAt)), title: n.title }))
      .slice(0, 40);
  }, [notes, rec]);
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && closeReplay();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [on]);
  if (!on || !rec) return null;
  const a = rec.frames[0].m;
  const b = rec.frames[rec.frames.length - 1].m;
  const pct = (m: number) => `${((m - a) / Math.max(1, b - a)) * 100}%`;
  const near = marks.filter((x) => Math.abs(x.m - minute) <= 6).at(-1);
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <div className="ov-hudglass w-full max-w-3xl rounded-2xl border px-4 py-3 text-slate-800 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => useReplay.getState().set({ playing: !playing, minute: minute >= b ? a : minute })}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-white"
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
          </button>
          <div className="w-20 shrink-0 text-sm font-bold tabular-nums">{clockOf(minute)}</div>
          <div className="relative flex-1">
            <input
              type="range"
              min={a}
              max={b}
              step={1}
              value={minute}
              onChange={(e) => useReplay.getState().set({ minute: Number(e.target.value), playing: false })}
              className="w-full accent-sky-600"
              aria-label="Time of day"
            />
            {marks.map((x, i) => (
              <span key={i} title={`${clockOf(x.m)} · ${x.title}`} className="absolute top-[-6px] h-2 w-0.5 rounded bg-amber-500" style={{ left: pct(x.m) }} />
            ))}
          </div>
          <button type="button" onClick={closeReplay} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-slate-100" title="Back to live (Esc)">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>⏪ Day replay — {clockOf(a)} to {clockOf(b)}</span>
          <span className="truncate pl-3">{near ? `${clockOf(near.m)} · ${near.title}` : "Drag to watch the day"}</span>
        </div>
      </div>
    </div>
  );
}
