"use client";

// Video call with an AI staff member: their 3D avatar, face-on, talks with lip movement,
// a voice that fits them, and live subtitles. Ask by voice (mic) or by typing.

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Mic, MicOff, PhoneOff, Send, Volume2, VolumeX } from "lucide-react";
import { Character } from "@/components/office/Character";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { sendChat } from "@/lib/ai/runner";
import { primeSpeech, speak, stopSpeaking, useVoiceInput, type VoiceLang } from "@/lib/hooks/useVoice";
import { captionLines, captionText, lineAt } from "@/lib/office/call-captions";
import { CEO_ID } from "@/lib/data/seed";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Face({ id, appearance, gender, talking }: { id: string; appearance: import("@/lib/data/types").Appearance; gender?: string; talking: boolean }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 1.42, 2.7], fov: 26, near: 0.1, far: 30 }} onCreated={({ camera }) => camera.lookAt(0, 1.28, 0)} gl={{ alpha: true }}>
      <hemisphereLight args={["#ffffff", "#94a3b8", 1.5]} />
      <directionalLight position={[2, 3, 4]} intensity={2.3} />
      <directionalLight position={[-3, 2, -2]} intensity={0.9} color="#93c5fd" />
      <Character id={`call-${id}`} name="" appearance={appearance} gender={gender} chibi preview still talking={talking} />
    </Canvas>
  );
}

export function VideoCall() {
  const callWith = useUI((s) => s.callWith);
  const emp = useOffice((s) => s.employees.find((e) => e.id === callWith));
  const ceo = useOffice((s) => s.settings.ceoAppearance);
  const ceoName = useOffice((s) => s.settings.ceoName);
  const lang = useOffice((s) => s.settings.language);
  const voiceLang: VoiceLang = lang === "ms" ? "ms-MY" : "en-MY";
  const [secs, setSecs] = useState(0);
  const [reply, setReply] = useState("");
  const [charAt, setCharAt] = useState(0);
  const [talking, setTalking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [voiceOn, setVoiceOn] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(0);
  const timer = useRef<number | null>(null);

  const caption = useMemo(() => captionText(reply), [reply]);
  const lines = useMemo(() => captionLines(caption), [caption]);
  const current = lines[lineAt(lines, charAt)]?.text ?? "";

  const end = () => {
    stopSpeaking();
    if (timer.current) window.clearInterval(timer.current);
    useUI.getState().set({ callWith: null });
  };

  /** Show and say a reply; without speech, captions advance on a timer. */
  const say = (r: string) => {
    setReply(r);
    setCharAt(0);
    const plain = captionText(r);
    if (timer.current) window.clearInterval(timer.current);
    const ls = captionLines(plain);
    const timed = () => {
      setTalking(true);
      let k = 0;
      timer.current = window.setInterval(() => {
        k++;
        if (k >= ls.length) {
          if (timer.current) window.clearInterval(timer.current);
          setTalking(false);
          return;
        }
        setCharAt(ls[k].start);
      }, 2600);
    };
    if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return timed();
    let gotWords = false;
    speak(r, {
      lang: voiceLang,
      female: emp?.gender === "female",
      onStart: () => setTalking(true),
      onEnd: () => setTalking(false),
      onWord: (i) => {
        gotWords = true;
        setCharAt(i);
      },
    });
    // some voices never send word events: fall back to timed captions
    window.setTimeout(() => {
      if (!gotWords && window.speechSynthesis.speaking) timed();
    }, 1500);
  };

  const ask = async (q: string) => {
    if (!emp || !q.trim() || busy) return;
    setBusy(true);
    setError(null);
    setText("");
    stopSpeaking();
    try {
      say(await sendChat(emp.id, q.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const voice = useVoiceInput({ lang: voiceLang, onText: setText, onDone: (t) => t.trim() && void ask(t) });

  // ring, then they pick up and say hello
  useEffect(() => {
    if (!emp) return;
    started.current = Date.now();
    setSecs(0);
    setReply("");
    setError(null);
    primeSpeech();
    const tick = window.setInterval(() => setSecs(Math.floor((Date.now() - started.current) / 1000)), 1000);
    let cancelled = false;
    setBusy(true);
    sendChat(emp.id, "Hi!", "The CEO just video-called you. Greet them warmly in one or two short spoken sentences and say what you're working on right now. No lists, no markdown.")
      .then((r) => !cancelled && say(r))
      .catch(() => !cancelled && say(`Hi ${ceoName}! I'm here — what do you need?`))
      .finally(() => !cancelled && setBusy(false));
    const esc = (e: KeyboardEvent) => e.key === "Escape" && end();
    window.addEventListener("keydown", esc);
    return () => {
      cancelled = true;
      window.clearInterval(tick);
      window.removeEventListener("keydown", esc);
      stopSpeaking();
    };
  }, [emp?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!emp) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-[#020617]/70 p-4 backdrop-blur-sm" role="dialog" aria-label={`Video call with ${emp.name}`}>
      <div className="ov-callin relative aspect-[16/10] w-full max-w-4xl overflow-hidden rounded-3xl bg-[#0f172a] text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
        {/* soft office backdrop */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,#334155_0%,#0f172a_55%,#020617_100%)]" />
        <div className="absolute inset-0 opacity-60 [background:radial-gradient(circle_at_15%_30%,rgba(251,191,36,0.25)_0,transparent_12%),radial-gradient(circle_at_80%_25%,rgba(56,189,248,0.25)_0,transparent_14%),radial-gradient(circle_at_65%_70%,rgba(167,139,250,0.2)_0,transparent_12%)] blur-md" />
        <div className="absolute inset-0">
          <Face id={emp.id} appearance={emp.appearance} gender={emp.gender} talking={talking} />
        </div>
        {/* header */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-[#020617]/70 to-transparent px-5 py-4">
          <div>
            <div className="text-lg font-bold">{emp.name}</div>
            <div className="text-xs text-[#cbd5e1]">{emp.title}</div>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#020617]/50 px-3 py-1 text-sm tabular-nums">
            <span className="h-2 w-2 rounded-full bg-[#22c55e]" />
            {fmt(secs)}
          </div>
        </div>
        {/* you, small tile */}
        <div className="absolute right-4 top-20 h-28 w-24 overflow-hidden rounded-2xl bg-gradient-to-b from-[#1e3a5f] to-[#0f172a] ring-2 ring-white/20 sm:h-36 sm:w-28">
          {emp.id !== CEO_ID && <Face id="ceo-self" appearance={ceo} talking={voice.listening} />}
          <div className="absolute inset-x-0 bottom-0 bg-[#020617]/60 py-0.5 text-center text-[10px]">You</div>
        </div>
        {/* subtitles */}
        <div className="absolute inset-x-0 bottom-24 flex justify-center px-6">
          {busy && !current ? (
            <div className="rounded-xl bg-[#020617]/70 px-4 py-2 text-sm text-[#cbd5e1]">{reply ? "Thinking…" : "Connecting…"}</div>
          ) : current ? (
            <div key={current} className="ov-rise max-w-2xl rounded-xl bg-[#020617]/75 px-4 py-2 text-center text-[17px] font-medium leading-snug shadow-lg">
              {current}
            </div>
          ) : null}
        </div>
        {error && <div className="absolute inset-x-6 bottom-40 rounded-lg bg-[#7f1d1d]/90 px-3 py-1.5 text-center text-xs">{error}</div>}
        {/* controls */}
        <form
          className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-[#020617]/85 to-transparent px-4 pb-4 pt-8"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(text);
          }}
        >
          {voice.supported && (
            <button
              type="button"
              onClick={() => (voice.listening ? voice.stop() : voice.start())}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${voice.listening ? "bg-[#ef4444]" : "bg-white/15 hover:bg-white/25"}`}
              title={voice.listening ? "Stop listening" : "Talk"}
            >
              {voice.listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={voice.listening ? "Listening…" : `Ask ${emp.name.split(" ")[0]} something…`}
            className="h-11 min-w-0 flex-1 rounded-full bg-white/10 px-4 text-sm text-white placeholder:text-[#94a3b8] outline-none ring-1 ring-white/15 focus:ring-[#38bdf8]"
          />
          <button type="submit" disabled={!text.trim() || busy} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0ea5e9] disabled:opacity-40" title="Send">
            <Send className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (voiceOn) stopSpeaking();
              setVoiceOn(!voiceOn);
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25"
            title={voiceOn ? "Subtitles only" : "Voice on"}
          >
            {voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button type="button" onClick={end} className="grid h-11 w-14 shrink-0 place-items-center rounded-full bg-[#ef4444] hover:bg-[#dc2626]" title="Hang up (Esc)">
            <PhoneOff className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
}
