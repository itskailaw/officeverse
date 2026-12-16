"use client";

// Ask OfficeVerse (phone): tap the mic and talk, or type. Numbers come back instantly; anything else
// goes to the right staff member, who answers in a sentence or two — shown and read aloud.

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Send, Volume2, VolumeX, X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { primeSpeech, speak, stopSpeaking, useVoiceInput, type VoiceLang } from "@/lib/hooks/useVoice";
import { runVoiceCommand } from "../voiceRun";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface Turn {
  q: string;
  a: string | null;
}

const SUGGEST = ["How much did we sell today?", "How many parcels to ship?", "Any urgent orders?", "Anything waiting for my approval?", "Ask Mia for a campaign idea"];

export function AskSheet({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const lang = useOffice((s) => s.settings.language);
  const voiceLang: VoiceLang = lang === "ms" ? "ms-MY" : "en-MY";
  const [text, setText] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const opened = useRef(useUI.getState().dialog);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText("");
    setBusy(true);
    stopSpeaking();
    setTurns((x) => [...x, { q: question, a: null }]);
    let answered = false;
    const answer = (a: string) => {
      answered = true;
      setTurns((x) => x.map((tn, i) => (i === x.length - 1 ? { ...tn, a } : tn)));
    };
    try {
      await runVoiceCommand(question, {
        has3D: false,
        say: (a, who) => {
          answer(a);
          if (voiceOn) speak(a, { lang: voiceLang, female: who?.female ?? true });
        },
        idle: () => answer("OK."),
      });
      // it opened a window (packing, approvals…): get out of the way
      if (useUI.getState().dialog !== opened.current || useUI.getState().callWith) return onClose();
      if (!answered) answer("Done.");
    } finally {
      setBusy(false);
    }
  };
  const voice = useVoiceInput({ lang: voiceLang, onText: setText, onDone: (q) => q.trim() && void ask(q) });

  useEffect(() => {
    primeSpeech();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("keydown", esc);
      stopSpeaking();
    };
  }, [onClose]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="ov-rise flex max-h-[88dvh] flex-col rounded-t-3xl bg-panel pb-[env(safe-area-inset-bottom)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={t("Ask OfficeVerse")}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-slate-300" />
        <div className="flex items-center gap-2 px-4 pt-2">
          <div className="flex-1 text-[17px] font-bold text-slate-900">{t("Ask OfficeVerse")}</div>
          <button
            onClick={() => {
              if (voiceOn) stopSpeaking();
              setVoiceOn(!voiceOn);
            }}
            className="grid h-9 w-9 place-items-center rounded-full text-slate-500 active:bg-slate-100"
            aria-label={voiceOn ? t("Mute answers") : t("Read answers aloud")}
          >
            {voiceOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full text-slate-500 active:bg-slate-100" aria-label={t("Close")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <div ref={list} className="min-h-[9rem] flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {!turns.length && (
            <div className="space-y-2">
              <p className="text-[13px] text-slate-500">{t("Tap the mic and ask, or try one of these:")}</p>
              <div className="flex flex-wrap gap-2">
                {SUGGEST.map((s) => (
                  <button key={s} onClick={() => void ask(s)} className="rounded-full bg-sky-50 px-3 py-1.5 text-[13px] font-medium text-sky-800 ring-1 ring-sky-200 active:bg-sky-100">
                    {t(s)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {turns.map((tn, i) => (
            <div key={i} className="space-y-1.5">
              <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-sky-600 px-3.5 py-2 text-[15px] text-white">{tn.q}</div>
              <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-2 text-[15px] leading-snug text-slate-800">
                {tn.a ?? (
                  <span className="flex items-center gap-2 text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" /> {t("Thinking…")}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center gap-3 border-t border-slate-100 px-4 pb-3 pt-3">
          {voice.supported && (
            <button
              onClick={() => {
                primeSpeech();
                stopSpeaking();
                if (voice.listening) voice.stop();
                else voice.start();
              }}
              disabled={busy}
              className={cn(
                "relative grid h-16 w-16 place-items-center rounded-full text-white shadow-lg transition active:scale-95 disabled:opacity-50",
                voice.listening ? "bg-red-500" : "bg-gradient-to-br from-sky-500 to-indigo-600",
              )}
              aria-label={voice.listening ? t("Stop listening") : t("Talk")}
            >
              {voice.listening && <span className="absolute inset-0 animate-ping rounded-full bg-red-400/60" />}
              <Mic className="relative h-7 w-7" />
            </button>
          )}
          <div className="text-[12px] text-slate-500">{voice.error ?? (voice.listening ? t("Listening… stop talking to send") : voice.supported ? t("Tap to talk") : t("Type your question"))}</div>
          <form
            className="flex w-full items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("Or type here…")}
              enterKeyHint="send"
              className="h-11 min-w-0 flex-1 rounded-full bg-slate-100 px-4 text-[16px] text-slate-900 outline-none ring-1 ring-slate-200 focus:ring-sky-400"
            />
            <button type="submit" disabled={!text.trim() || busy} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sky-600 text-white disabled:opacity-40" aria-label={t("Send")}>
              <Send className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
