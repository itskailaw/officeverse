"use client";

// "Hey Office": while the office is open (and the setting is on), it listens for the wake phrase.
// Then it does what you say — opens a screen, starts the briefing show, calls someone — or the
// right staff member answers out loud. A small pill shows when it's listening; nothing is recorded.

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { useMusic } from "@/lib/audio/music";
import { ctor, primeSpeech, speak, speakable, stopSpeaking, type Recognition } from "@/lib/hooks/useVoice";
import { afterWake, SAYS, voiceCommand, type VoiceCmd } from "@/lib/office/voice-commands";
import { quickAnswer } from "@/lib/office/voice-quick";
import { sendChat } from "@/lib/ai/runner";
import { runBriefingShow } from "./BriefingShow";
import { openReplay } from "@/components/office/Replay";
import { openWelcome } from "./WelcomeBrief";
import { startDance } from "@/lib/office/dance";
import { runStandup } from "@/lib/hooks/useStaffTalk";
import { demoEcommerce } from "@/lib/data/demo";
import { cn } from "@/lib/utils";

type Phase = "idle" | "awake" | "thinking" | "speaking";
const ARMED_MS = 7000;

export const wakeWordSupported = () => !!ctor();

export function WakeWord() {
  const on = useOffice((s) => !!s.settings.wakeWord);
  const lang = useOffice((s) => s.settings.language);
  const inCall = useUI((s) => !!s.callWith);
  const [phase, setPhase] = useState<Phase>("idle");
  const [heard, setHeard] = useState("");
  const [said, setSaid] = useState("");
  const rec = useRef<Recognition | null>(null);
  const armedUntil = useRef(0);
  const busy = useRef(false);
  const live = useRef(true);

  useEffect(() => {
    live.current = on && !inCall;
    if (!live.current) {
      rec.current?.abort();
      rec.current = null;
      return;
    }
    const C = ctor();
    if (!C) return;
    let stopped = false;
    let restarts = 0;

    // say it (doesn't hold up the next command; what we say isn't heard back — see onresult)
    const reply = (text: string, who?: { female: boolean }) => {
      setSaid(text);
      setPhase("speaking");
      let ended = false;
      const finish = () => {
        if (ended) return;
        ended = true;
        setPhase((p) => (p === "speaking" ? "idle" : p));
      };
      if (!("speechSynthesis" in window)) return void setTimeout(finish, 3500);
      speak(text, { lang: lang === "ms" ? "ms-MY" : "en-MY", female: who?.female ?? true, onEnd: () => setTimeout(finish, 1200) });
      setTimeout(finish, Math.max(4000, text.split(" ").length * 450));
    };

    const run = async (cmd: VoiceCmd, raw: string) => {
      const ui = useUI.getState();
      const office = useOffice.getState();
      const close = () => ui.set({ dialog: null, tv: false, firstPerson: false, tour: false });
      switch (cmd.kind) {
        case "stop":
          return setPhase("idle");
        case "open": {
          const t = cmd.target;
          if (t === "glance") openWelcome();
          else if (t === "process" || t === "labels") ui.set({ dialog: "fulfil", fulfilStage: t === "process" ? "process" : "ship" });
          else if (t === "approvals") ui.set({ dialog: "dashboard", dashboardTab: "approvals" });
          else if (t === "team") ui.set({ dialog: "dashboard", dashboardTab: "team" });
          else if (t === "dashboard") ui.set({ dialog: "dashboard", dashboardTab: "overview" });
          else ui.set({ dialog: t });
          return reply(SAYS[t]);
        }
        case "close":
          close();
          return reply(SAYS.close);
        case "home":
          close();
          ui.camera({ kind: "reset" });
          return reply(SAYS.home);
        case "tv":
          ui.set({ dialog: null, tv: true });
          return reply(SAYS.tv);
        case "show":
          ui.set({ dialog: null });
          void runBriefingShow();
          return;
        case "standup":
          ui.set({ dialog: null });
          void runStandup();
          return reply(SAYS.standup);
        case "walk":
          ui.set({ dialog: null, firstPerson: true });
          return reply(SAYS.walk);
        case "tour":
          ui.set({ dialog: null, tour: true });
          return reply(SAYS.tour);
        case "replay":
          ui.set({ dialog: null });
          return reply(openReplay() ? SAYS.replay : "Nothing to replay yet today.");
        case "holo":
          ui.set({ holo: !ui.holo });
          return reply(SAYS.holo);
        case "dance":
          startDance();
          return reply(SAYS.dance);
        case "music":
          void useMusic.getState().toggle();
          return;
        case "light":
          office.updateSettings({ lighting: cmd.mode });
          return reply(SAYS[cmd.mode]);
        case "call":
          ui.set({ dialog: null, callWith: cmd.id });
          return;
        case "numbers": {
          const s = useLive.getState().summary;
          const e = !s && office.settings.demoMode ? demoEcommerce() : null;
          const a = quickAnswer(cmd.text, {
            today: s?.today ?? (e ? { revenue: e.today.shopee + e.today.lazada, orders: 0 } : null),
            yesterday: s?.yesterday ?? null,
            monthToDate: s?.monthToDate ?? (e ? { revenue: e.mtd, orders: 0 } : null),
            target: office.settings.salesTarget ?? null,
            toPack: s?.toPack ?? (e ? { readyToShip: e.parcels.shopee, processed: e.parcels.lazada, urgent: 0 } : null),
            adsBalance: s?.ads.shopee?.balance ?? null,
            approvals: office.approvals.filter((x) => x.status === "pending").length,
          });
          if (a) return reply(a);
          return run({ kind: "ask", id: null, text: raw }, raw);
        }
        case "ask": {
          const emp = office.employees.find((x) => x.id === (cmd.id ?? "emp-ea") && x.active) ?? office.employees.find((x) => x.active);
          if (!emp) return reply("Nobody's in the office right now.");
          setPhase("thinking");
          office.addChatMessage({ employeeId: emp.id, role: "ceo", content: `🎙️ ${cmd.text}` });
          try {
            const r = await sendChat(
              emp.id,
              cmd.text,
              "The CEO asked you out loud ('Hey Office') and will HEAR your reply. Answer in one to three short spoken sentences, under 60 words. No markdown, lists, tables or emoji.",
            );
            useOffice.getState().addChatMessage({ employeeId: emp.id, role: "employee", content: r });
            return reply(speakable(r), { female: emp.gender === "female" });
          } catch {
            return reply("Sorry, I couldn't get an answer just now.");
          }
        }
      }
    };

    const handle = async (command: string) => {
      if (busy.current) return;
      busy.current = true;
      armedUntil.current = 0;
      setHeard(command);
      try {
        const staff = useOffice.getState().employees.filter((e) => e.active).map((e) => ({ id: e.id, name: e.name }));
        await run(voiceCommand(command, staff), command);
      } finally {
        busy.current = false;
      }
    };

    const start = () => {
      if (stopped || !live.current) return;
      const r = new C();
      r.lang = lang === "ms" ? "ms-MY" : "en-MY";
      r.continuous = true;
      r.interimResults = false;
      r.onresult = (e) => {
        // don't listen to ourselves talking
        if (busy.current || window.speechSynthesis?.speaking) return;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (!res.isFinal) continue;
          const text = res[0].transcript.trim();
          if (!text) continue;
          if (Date.now() < armedUntil.current) {
            void handle(text);
            continue;
          }
          const rest = afterWake(text);
          if (rest === null) continue;
          if (rest) void handle(rest);
          else {
            armedUntil.current = Date.now() + ARMED_MS;
            setHeard("");
            setSaid("");
            setPhase("awake");
            setTimeout(() => setPhase((p) => (p === "awake" && Date.now() >= armedUntil.current ? "idle" : p)), ARMED_MS + 100);
          }
        }
      };
      r.onerror = (e) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          stopped = true;
          useOffice.getState().updateSettings({ wakeWord: false });
          useUI.getState().toast("error", "\"Hey Office\" needs the microphone — allow it for OfficeVerse in your browser, then switch it on again.");
        }
      };
      // browsers stop listening every so often: start again (gently, if it keeps failing)
      r.onend = () => {
        rec.current = null;
        if (stopped || !live.current) return;
        restarts++;
        setTimeout(start, restarts > 20 ? 5000 : 300);
      };
      rec.current = r;
      try {
        r.start();
      } catch {
        setTimeout(start, 1500);
      }
    };
    const vis = () => {
      if (document.visibilityState === "hidden") rec.current?.abort();
      else if (!rec.current) start();
    };
    primeSpeech();
    start();
    const reset = window.setInterval(() => (restarts = 0), 60_000);
    document.addEventListener("visibilitychange", vis);
    return () => {
      stopped = true;
      window.clearInterval(reset);
      document.removeEventListener("visibilitychange", vis);
      rec.current?.abort();
      rec.current = null;
    };
  }, [on, inCall, lang]);

  if (!on || inCall) return null;
  const active = phase !== "idle";
  return (
    <div className="pointer-events-none fixed bottom-20 left-4 z-[55] flex max-w-[min(420px,calc(100vw-2rem))] flex-col items-start gap-2">
      {active && (
        <div className="ov-rise pointer-events-auto rounded-2xl border border-white/20 bg-[#0f172a]/90 px-4 py-3 text-white shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#7dd3fc]">
            {phase === "awake" ? "Yes? I'm listening…" : phase === "thinking" ? "Thinking…" : "Hey Office"}
            <button
              type="button"
              className="ml-auto grid h-5 w-5 place-items-center rounded-full hover:bg-white/15"
              onClick={() => {
                stopSpeaking();
                armedUntil.current = 0;
                setPhase("idle");
              }}
              aria-label="Dismiss"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          {heard && <div className="mt-1 text-sm text-[#cbd5e1]">“{heard}”</div>}
          {phase === "speaking" && said && <div className="mt-1 text-[15px] font-medium leading-snug">{said}</div>}
        </div>
      )}
      <button
        type="button"
        onClick={() => useOffice.getState().updateSettings({ wakeWord: false })}
        title="Listening for “Hey Office” — click to turn off"
        className={cn(
          "pointer-events-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur transition",
          active ? "bg-[#0ea5e9] text-white" : "ov-hudglass text-slate-600 hover:text-slate-900",
        )}
      >
        <span className="relative flex h-2 w-2">
          <span className={cn("absolute inline-flex h-full w-full rounded-full opacity-60", active ? "animate-ping bg-white" : "bg-emerald-400")} />
          <span className={cn("relative inline-flex h-2 w-2 rounded-full", active ? "bg-white" : "bg-emerald-500")} />
        </span>
        {active ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="hidden" />}
        “Hey Office”
      </button>
    </div>
  );
}
