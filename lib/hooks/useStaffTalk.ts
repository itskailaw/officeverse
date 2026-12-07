"use client";

import { bumpStat } from "@/lib/hooks/useAchievements";
import { useEffect } from "react";
import { create } from "zustand";
import { getSim } from "@/lib/office/runtime";
import { useLive } from "@/lib/integrations/client";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useMoments } from "@/lib/office/moments";
import { CEO_ID } from "@/lib/data/seed";
import { artidesSummary, amareSummary } from "@/lib/data/business";
import { inStandupWindow, pickVisit, standupLines, visitReasons, type Line, type StandupFacts, type Visit } from "@/lib/office/standup";
import { ROOMS } from "@/lib/office/layout";
import { playSound } from "@/lib/motion";
import { useEventCam } from "@/lib/office/eventcam";

const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
const klClock = () => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
const klWeekday = () => new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kuala_Lumpur", weekday: "short" }).format(new Date());
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// items running low (the stock API is the source of truth; refreshed every 10 minutes)
let lowStock: number | undefined;
let lowAt = 0;
async function loadLowStock() {
  if (Date.now() - lowAt < 10 * 60_000) return;
  lowAt = Date.now();
  try {
    const r = await fetch("/api/stock", { cache: "no-store" });
    if (!r.ok) return;
    const j = (await r.json()) as { levels?: { level: string }[] };
    if (j.levels) lowStock = j.levels.filter((l) => l.level === "low" || l.level === "out").length;
  } catch {}
}

/** Everything the stand-up and visits talk about, from the live figures and the office. */
export function collectFacts(): StandupFacts {
  const s = useLive.getState().summary;
  const st = useOffice.getState();
  const today = klToday();
  const tasks: Record<string, string[]> = {};
  for (const t of st.tasks) if (["queued", "running", "validating", "waiting_data"].includes(t.status)) (tasks[t.employeeId] ??= []).push(t.title);
  const approvals: Record<string, string[]> = {};
  for (const a of st.approvals) if (a.status === "pending") (approvals[a.employeeId] ??= []).push(a.summary);
  const art = st.settings.artides;
  const ama = st.settings.amare;
  const as = art && (art.projects.length || art.quotes.length) ? artidesSummary(art, today) : null;
  const ms = ama && ama.jobs.length ? amareSummary(ama, today) : null;
  const profit = s?.profit?.total;
  return {
    sales: s ? { todayOrders: s.today.orders, todayRevenue: s.today.revenue, yesterdayOrders: s.yesterday.orders, yesterdayRevenue: s.yesterday.revenue } : null,
    pack: s ? { total: s.toPack.total ?? s.toPack.readyToShip + (s.toPack.processed ?? 0), toProcess: s.toPack.readyToShip, urgent: s.toPack.urgent } : null,
    cancelledToday: s?.cancelledToday,
    returnsOpen: s?.returns?.available ? s.returns.open : undefined,
    lowStock,
    adsBalance: s?.ads.shopee?.balance ?? null,
    margin: profit && profit.costCoverage >= 0.5 ? profit.margin : null,
    artides: as ? { activeProjects: as.activeProjects, overdue: as.overdueMilestones, installsThisWeek: as.installationsThisWeek, quotesPending: as.quotationsPending } : null,
    amare: ms ? { jobsInProgress: ms.jobsInProgress, dueThisWeek: ms.dueThisWeek, overdue: ms.overdue.length, qaPending: ms.qaPending } : null,
    tasks,
    approvals,
  };
}

/** Staff who are in the office and free to walk over (not on a break, in a meeting or being carried). */
function available() {
  const sim = getSim();
  const busy = new Set(useOffice.getState().meetings.filter((m) => m.status === "in_progress").flatMap((m) => m.attendeeIds));
  return useOffice
    .getState()
    .employees.filter((e) => e.active && !busy.has(e.id))
    .map((e) => e.id)
    .filter((id) => {
      const a = sim.agents.get(id);
      return a && !a.isCEO && a.intent !== "held" && a.intent !== "meeting" && a.intent !== "summoned" && a.intent !== "break";
    });
}

const arrived = (id: string) => {
  const a = getSim().agents.get(id);
  return !a || (!a.arrival && !a.glide && a.pose !== "walk");
};

/** Stand-up transcript shown on screen while it runs. */
export const useStandup = create<{ running: boolean; lines: (Line & { name: string })[]; current: number; set: (p: Partial<{ running: boolean; lines: (Line & { name: string })[]; current: number }>) => void }>((set) => ({
  running: false,
  lines: [],
  current: -1,
  set: (p) => set(p),
}));

let visitBusy = false;

/** The visit card: who came over, what they said, and the button that deals with it. */
export const useVisitCard = create<{ visit: { id: string; name: string; text: string; action: Visit["action"] } | null; set: (v: { id: string; name: string; text: string; action: Visit["action"] } | null) => void }>((set) => ({
  visit: null,
  set: (visit) => set({ visit }),
}));


/** Everyone with something to report gathers at the Atrium stage (or the boardroom table) and gives a one-line update. */
export async function runStandup(opts: { auto?: boolean } = {}) {
  if (!opts.auto) bumpStat("standups");
  const ui = useUI.getState();
  if (useStandup.getState().running) return;
  if (useOffice.getState().meetings.some((m) => m.status === "in_progress")) {
    if (!opts.auto) ui.toast("info", "A meeting is already on in the boardroom.");
    return;
  }
  await loadLowStock();
  const names = new Map(useOffice.getState().employees.map((e) => [e.id, e.name]));
  const lines = standupLines(collectFacts(), available(), 8);
  if (!lines.length) {
    if (!opts.auto) ui.toast("info", "Nobody's free for a stand-up right now.");
    return;
  }
  const sim = getSim();
  const ids = lines.map((l) => l.id);
  const withCeo = ui.firstPerson || ui.tour ? undefined : CEO_ID;
  // on the Atrium stage: the team stands in a half-circle facing it (boardroom table if the stage was moved out)
  const stage = sim.layout.furniture.find((f) => f.type === "stage");
  let speaking = lines;
  let where: { x: number; z: number; label: string };
  if (stage) {
    const R = 2.9;
    lines.forEach((l, i) => {
      const t = lines.length > 1 ? (i / (lines.length - 1) - 0.5) * 2.4 : 0;
      const x = stage.x + Math.sin(stage.rot + t) * R;
      const z = stage.z + Math.cos(stage.rot + t) * R;
      sim.goToPoint(l.id, x, z, "meeting", Math.atan2(stage.x - x, stage.z - z));
    });
    where = { x: stage.x, z: stage.z + 1.5, label: "at the Atrium stage" };
  } else {
    const seated = sim.callMeeting(ids, withCeo);
    speaking = lines.filter((l) => seated[l.id]);
    const room = ROOMS.find((r) => r.id === "boardroom");
    where = { x: room ? (room.x0 + room.x1) / 2 : 0, z: room ? (room.z0 + room.z1) / 2 : 0, label: "in the boardroom" };
  }
  useStandup.getState().set({ running: true, current: -1, lines: speaking.map((l) => ({ ...l, name: names.get(l.id) ?? "" })) });
  useMoments.getState().setQuiet(true);
  if (!ui.firstPerson && !ui.tour) ui.camera({ kind: "focus", x: where.x, z: where.z });
  ui.toast("info", opts.auto ? `☀️ Morning stand-up — the team is gathering ${where.label}` : `☀️ Stand-up — the team is heading ${where.label === "at the Atrium stage" ? "to the Atrium stage" : "to the boardroom"}`);
  try {
    // wait for people to sit down (up to 30 s)
    for (let i = 0; i < 60 && !ids.every(arrived); i++) {
      if (!useStandup.getState().running) return;
      await wait(500);
    }
    const sounds = useOffice.getState().settings.sounds;
    for (let i = 0; i < speaking.length; i++) {
      if (!useStandup.getState().running) return;
      const l = speaking[i];
      useStandup.getState().set({ current: i });
      useMoments.getState().say(l.id, l.text, 5600);
      const a = sim.agents.get(l.id);
      if (a) a.gesture = "talk";
      playSound("pop", sounds);
      await wait(5800);
      if (a) a.gesture = "idle";
    }
    useMoments.getState().cheer(2500);
    await wait(2500);
  } finally {
    sim.endMeeting(ids, withCeo);
    useMoments.getState().setQuiet(false);
    useStandup.getState().set({ running: false, current: -1 });
  }
}

export function stopStandup() {
  useStandup.getState().set({ running: false });
}

/** One staff member walks over to the CEO, says what's urgent, and goes back. */
async function makeVisit(id: string, text: string, action: Visit["action"] = "labels") {
  const sim = getSim();
  const me = sim.agents.get(CEO_ID);
  if (!me) return;
  visitBusy = true;
  try {
    // in walk mode come to where you are; otherwise the CEO office visitor chair
    if (useUI.getState().firstPerson) {
      const a = sim.agents.get(id);
      const dx = (a?.x ?? me.x) - me.x;
      const dz = (a?.z ?? me.z) - me.z;
      const d = Math.hypot(dx, dz) || 1;
      sim.goToPoint(id, me.x + (dx / d) * 2, me.z + (dz / d) * 2, "summoned", Math.atan2(-dx, -dz));
    } else if (!sim.summonToCEO(id)) return;
    for (let i = 0; i < 120 && !arrived(id); i++) await wait(500);
    const name = useOffice.getState().employees.find((e) => e.id === id)?.name.split(" ")[0] ?? "Staff";
    useMoments.getState().say(id, text, 25_000);
    useMoments.getState().emote(id, "✋", 3000);
    playSound("ding", useOffice.getState().settings.sounds);
    // wait beside you until you answer the card (or 25 s)
    useVisitCard.getState().set({ id, name, text, action });
    if (!useUI.getState().firstPerson) useEventCam.getState().show(me.x, me.z, `${name} came to see you`);
    for (let i = 0; i < 50 && useVisitCard.getState().visit?.id === id; i++) await wait(500);
  } finally {
    if (useVisitCard.getState().visit?.id === id) useVisitCard.getState().set(null);
    useMoments.getState().say(id, "", 0);
    sim.returnToDesk(id);
    visitBusy = false;
  }
}

const VISIT_KEY = "ov:visits";
function readVisits(): { at: number; keys: Record<string, number> } {
  try {
    const v = JSON.parse(localStorage.getItem(VISIT_KEY) ?? "null");
    if (v && typeof v.at === "number") return v;
  } catch {}
  return { at: 0, keys: {} };
}

/**
 * Runs the daily stand-up (once a day after the set time, on weekdays) and proactive visits
 * (a staff member walks to the CEO about urgent parcels, approvals, low stock; at most one every 10 minutes,
 * the same reason at most once an hour).
 */
export function useStaffTalk() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as Record<string, unknown>).__ovTalk = { runStandup, collectFacts, makeVisit };
    const tick = async () => {
      const st = useOffice.getState().settings;
      const ui = useUI.getState();
      if (document.hidden || ui.photo || ui.tour) return;
      // daily stand-up
      if (st.standup !== false && !["Sat", "Sun"].includes(klWeekday()) && inStandupWindow(klClock(), st.standupTime || "09:30")) {
        let last = "";
        try {
          last = localStorage.getItem("ov:standup-day") ?? "";
        } catch {}
        if (last !== klToday() && !useStandup.getState().running && !ui.dialog) {
          try {
            localStorage.setItem("ov:standup-day", klToday());
          } catch {}
          void runStandup({ auto: true });
          return;
        }
      }
      // proactive visits
      if (st.staffVisits === false || visitBusy || useStandup.getState().running || ui.dialog) return;
      await loadLowStock();
      const last = readVisits();
      const v = pickVisit(visitReasons(collectFacts(), available()), last, Date.now());
      if (!v) return;
      last.at = Date.now();
      last.keys[v.key] = Date.now();
      try {
        localStorage.setItem(VISIT_KEY, JSON.stringify(last));
      } catch {}
      void makeVisit(v.id, v.text, v.action);
    };
    const first = setTimeout(tick, 45_000);
    const t = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
}
