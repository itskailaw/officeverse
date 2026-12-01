"use client";

import { stopStandup, useStandup } from "@/lib/hooks/useStaffTalk";
import { useUI } from "@/lib/store/ui-store";
import { cn } from "@/lib/utils";

/** The stand-up as it happens: who's speaking and what they've said so far (so you don't have to zoom in). */
export function StandupPanel() {
  const { running, lines, current } = useStandup();
  const hidden = useUI((s) => s.photo || s.tour);
  if (!running || hidden || !lines.length) return null;
  return (
    <div className="ov-rise pointer-events-auto absolute left-[76px] top-16 z-30 w-[min(340px,calc(100vw-88px))] rounded-2xl bg-slate-950/80 p-3 text-white shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-bold">☀️ Stand-up</span>
        <span className="text-[11px] text-[#94a3b8]">{current < 0 ? "gathering in the boardroom…" : `${current + 1} of ${lines.length}`}</span>
        <button type="button" onClick={stopStandup} className="ml-auto rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/20">
          End
        </button>
      </div>
      <ol className="space-y-1.5">
        {lines.map((l, i) => (
          <li key={l.id} className={cn("rounded-lg px-2 py-1 text-xs transition-all duration-300", i === current ? "bg-sky-500/25 ring-1 ring-sky-400/60" : i < current ? "opacity-80" : "opacity-35")}>
            <b className="text-[#bae6fd]">{l.name.split(" ")[0]}</b> <span className="text-[#f1f5f9]">{i <= current ? l.text : "…"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
