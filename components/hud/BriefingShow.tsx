"use client";

// Morning briefing show: Sophia walks to the Atrium stage, the camera frames her, and she presents
// today's slides out loud with subtitles — like a little news broadcast.

import { create } from "zustand";
import { X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useWeather, weatherIcon } from "@/lib/office/weather";
import { getSim } from "@/lib/office/runtime";
import { collectFacts } from "@/lib/hooks/useStaffTalk";
import { useMoments } from "@/lib/office/moments";
import { speak, stopSpeaking } from "@/lib/hooks/useVoice";
import { briefingSlides, type Slide } from "@/lib/office/briefing-show";

const HOST = "emp-ea";

export const useShow = create<{ on: boolean; i: number; slides: Slide[]; set: (p: Partial<{ on: boolean; i: number; slides: Slide[] }>) => void }>((set) => ({
  on: false,
  i: 0,
  slides: [],
  set: (p) => set(p),
}));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Say a line and resolve when it's done (or after a reading-time fallback). */
function sayLine(text: string, female: boolean) {
  return new Promise<void>((resolve) => {
    const fallback = Math.max(3500, text.split(" ").length * 380);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    const lang = useOffice.getState().settings.language === "ms" ? "ms-MY" : "en-MY";
    try {
      speak(text, { lang, female, onEnd: () => setTimeout(finish, 500) });
    } catch {}
    setTimeout(finish, fallback + 4000);
    // no speech engine: move on after reading time
    if (typeof window === "undefined" || !("speechSynthesis" in window)) setTimeout(finish, fallback);
  });
}

export async function runBriefingShow() {
  const ui = useUI.getState();
  if (useShow.getState().on) return;
  const o = useOffice.getState();
  const host = o.employees.find((e) => e.id === HOST && e.active) ?? o.employees.find((e) => e.active);
  if (!host) return ui.toast("info", "Nobody's in to present the briefing.");
  const w = useWeather.getState().w;
  const slides = briefingSlides(collectFacts(), {
    ceoName: o.settings.ceoName,
    date: new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" }).format(new Date()),
    weather: w ? `${weatherIcon(w)} ${w.temp}°${w.raining ? ", raining" : ""}` : null,
    approvals: o.approvals.filter((a) => a.status === "pending").length,
    topTasks: o.tasks.filter((t) => t.status === "running" || t.status === "queued").map((t) => t.title).slice(0, 4),
  });
  const sim = getSim();
  const stage = sim.layout.furniture.find((f) => f.type === "stage");
  useShow.getState().set({ on: true, i: 0, slides });
  useMoments.getState().setQuiet(true);
  if (stage) {
    const x = stage.x + Math.sin(stage.rot) * 1.3;
    const z = stage.z + Math.cos(stage.rot) * 1.3;
    sim.goToPoint(host.id, x, z, "meeting", stage.rot);
    if (!ui.firstPerson) ui.camera({ kind: "focus", x, z, zoom: 90 });
  } else if (!ui.firstPerson) {
    const a = sim.agents.get(host.id);
    if (a) ui.camera({ kind: "focus", x: a.x, z: a.z, zoom: 90 });
  }
  try {
    // give her a few seconds to walk over
    for (let k = 0; k < 16; k++) {
      const a = sim.agents.get(host.id);
      if (!useShow.getState().on) return;
      if (a && !a.path.length) break;
      await wait(500);
    }
    for (let i = 0; i < slides.length; i++) {
      if (!useShow.getState().on) return;
      useShow.getState().set({ i });
      const a = sim.agents.get(host.id);
      if (a) a.gesture = "talk";
      useMoments.getState().say(host.id, slides[i].say, 60_000);
      await sayLine(slides[i].say, host.gender === "female");
      if (a) a.gesture = "idle";
    }
    useMoments.getState().cheer(2000);
    await wait(1500);
  } finally {
    stopSpeaking();
    useMoments.getState().say(host.id, "", 1);
    useMoments.getState().setQuiet(false);
    sim.returnToDesk(host.id);
    useShow.getState().set({ on: false });
  }
}

export function stopBriefingShow() {
  stopSpeaking();
  useShow.getState().set({ on: false });
}

/** Broadcast-style overlay: lower third, the slide, and subtitles. */
export function BriefingShowOverlay() {
  const { on, i, slides } = useShow();
  const host = useOffice((s) => s.employees.find((e) => e.id === HOST));
  if (!on) return null;
  const s = slides[i];
  if (!s) return null;
  const tone = s.tone === "bad" ? "#f87171" : s.tone === "warn" ? "#fbbf24" : "#f8fafc";
  return (
    <div className="pointer-events-none absolute inset-0 z-40">
      {/* slide */}
      <div key={i} className="ov-rise absolute right-6 top-20 w-[min(420px,42vw)] rounded-3xl border border-white/15 bg-[#0b1424]/80 p-6 text-white shadow-2xl backdrop-blur-xl">
        <div className="text-[11px] font-semibold uppercase tracking-[0.25em] text-[#7dd3fc]">{s.kicker}</div>
        <div className="mt-1 text-2xl font-bold leading-tight">{s.title}</div>
        {s.big && (
          <div className="mt-2 text-5xl font-extrabold tabular-nums" style={{ color: tone }}>
            {s.big}
          </div>
        )}
        {s.points && s.points.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-[15px] text-[#e2e8f0]">
            {s.points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="text-[#38bdf8]">●</span>
                {p}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-1">
          {slides.map((_, k) => (
            <span key={k} className={`h-1 flex-1 rounded-full ${k <= i ? "bg-[#38bdf8]" : "bg-white/15"}`} />
          ))}
        </div>
      </div>
      {/* lower third + subtitles */}
      <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-3 px-4">
        <div className="max-w-3xl rounded-xl bg-[#020617]/80 px-4 py-2 text-center text-[17px] font-medium text-white shadow-lg">{s.say}</div>
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-gradient-to-r from-[#0ea5e9] to-[#6366f1] py-1.5 pl-4 pr-1.5 text-white shadow-xl">
          <span className="text-sm font-bold">☀️ Morning Briefing</span>
          <span className="text-sm text-white/85">with {host?.name ?? "Sophia"}</span>
          <button type="button" onClick={stopBriefingShow} className="grid h-7 w-7 place-items-center rounded-full bg-white/20 hover:bg-white/30" title="End the show">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
