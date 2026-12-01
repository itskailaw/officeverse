"use client";

import { useEffect } from "react";
import { stopStandup, useStandup, useVisitCard } from "@/lib/hooks/useStaffTalk";
import { useLive } from "@/lib/integrations/client";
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

const ACTIONS = {
  labels: { label: "🖨️ Print labels", run: () => useUI.getState().set({ dialog: "fulfil", fulfilStage: useLive.getState().summary?.toPack.readyToShip ? "process" : "ship" }) },
  approvals: { label: "✅ Review", run: () => useUI.getState().set({ dialog: "dashboard", dashboardTab: "approvals" }) },
  stock: { label: "📦 Open Stock", run: () => useUI.getState().set({ dialog: "stock" }) },
  ads: { label: "📈 Open Dashboard", run: () => useUI.getState().set({ dialog: "dashboard", dashboardTab: "overview" }) },
} as const;

/** A staff member came over about something urgent: what they said, and a button that deals with it. */
export function VisitCard() {
  const v = useVisitCard((s) => s.visit);
  const hidden = useUI((s) => s.photo || s.tour);
  // free the mouse (walk mode) so the buttons can be clicked
  useEffect(() => {
    if (v && document.pointerLockElement) document.exitPointerLock();
  }, [v]);
  if (!v || hidden) return null;
  const a = ACTIONS[v.action];
  const close = () => useVisitCard.getState().set(null);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-20 z-40 flex justify-center px-4">
      <div key={v.id + v.text} className="ov-pop pointer-events-auto w-[min(420px,100%)] rounded-2xl bg-slate-950/85 p-3 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7dd3fc]">✋ {v.name} came to see you</div>
        <div className="mt-1 text-sm leading-snug">{v.text}</div>
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              a.run();
              close();
            }}
            className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            {a.label}
          </button>
          <button type="button" onClick={close} className="rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/20">
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
