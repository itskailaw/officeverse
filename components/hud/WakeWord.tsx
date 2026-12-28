"use client";

// "Hey Office": while the office is open (and the setting is on), it listens for the wake phrase.
// Then it does what you say — opens a screen, starts the briefing show, calls someone — or the
// right staff member answers out loud. A small pill shows when it's listening; nothing is recorded.

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { ctor, primeSpeech, speak, stopSpeaking, type Recognition } from "@/lib/hooks/useVoice";
import { afterWake } from "@/lib/office/voice-commands";
import { runVoiceCommand } from "./voiceRun";
import { cn } from "@/lib/utils";

type Phase = "idle" | "awake" | "thinking" | "speaking";
const ARMED_MS = 7000;

export const wakeWordSupported = () => !!ctor();

const BLOCKED = "The microphone is blocked for this site. Click the 🔒 icon left of the web address → Microphone → Allow, then reload.";

async function micState(): Promise<PermissionState | "unknown"> {
  try {
    return (await navigator.permissions.query({ name: "microphone" as PermissionName })).state;
  } catch {
    return "unknown";
  }
}

/** Switch "Hey Office" on from a click: asks for the microphone first, so the browser shows its prompt. */
export async function enableWakeWord(on = true) {
  const office = useOffice.getState();
  if (!on) return office.updateSettings({ wakeWord: false });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    office.updateSettings({ wakeWord: true });
    useUI.getState().toast("success", "“Hey Office” is listening");
  } catch (e) {
    const name = (e as { name?: string })?.name;
    useUI.getState().toast("error", name === "NotFoundError" ? "No microphone found on this device." : BLOCKED);
  }
}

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

    const handle = async (command: string) => {
      if (busy.current) return;
      busy.current = true;
      armedUntil.current = 0;
      setHeard(command);
      try {
        await runVoiceCommand(command, { say: reply, thinking: () => setPhase("thinking"), idle: () => setPhase("idle"), has3D: true });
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
          void micState().then((st) => {
            if (st === "denied") {
              // really blocked: switch it off and say how to allow it
              useOffice.getState().updateSettings({ wakeWord: false });
              useUI.getState().toast("error", BLOCKED);
              return;
            }
            // the browser only lets the mic start after a click on the page: wait quietly for one
            const again = () => {
              window.removeEventListener("pointerdown", again);
              if (!live.current) return;
              stopped = false;
              start();
            };
            window.addEventListener("pointerdown", again, { once: true });
          });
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
