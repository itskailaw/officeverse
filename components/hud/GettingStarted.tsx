"use client";

// The getting-started card for a new owner (offices set up with the wizard): a short checklist
// whose steps tick themselves as they are done, each opening the right screen.

import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, Rocket, X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { supabaseConfigured } from "@/lib/supabase/client";
import { ceoExtrasOn } from "@/lib/data/setup";
import { gettingStartedSteps, shouldEndDemo, type StepId } from "@/lib/data/getting-started";
import { cn } from "@/lib/utils";

const OPEN_KEY = "ov:getting-started-open";

export function GettingStarted() {
  const profile = useOffice((s) => !!s.settings.profile);
  const setupDone = useOffice((s) => s.settings.setupDone);
  const gs = useOffice((s) => s.settings.gettingStarted);
  const logoUrl = useOffice((s) => s.settings.logoUrl);
  const salesTarget = useOffice((s) => s.settings.salesTarget);
  const demoMode = useOffice((s) => s.settings.demoMode);
  const ceoExtras = useOffice((s) => ceoExtrasOn(s.furniture).length);
  const status = useLive((s) => s.status);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved choice once
      if (localStorage.getItem(OPEN_KEY) === "0") setOpen(false);
    } catch {}
  }, []);

  const integrations = status?.integrations ?? null;

  // first real shop connected: sample data steps aside
  useEffect(() => {
    if (!shouldEndDemo({ demoMode, profile, alreadyAuto: !!gs?.demoAutoOff, integrations })) return;
    const st = useOffice.getState();
    st.updateSettings({ demoMode: false, gettingStarted: { ...st.settings.gettingStarted, demoAutoOff: true } });
    useUI.getState().toast("success", "Your shop is connected, so sample data is now off. You can turn it back on in Settings → Data.");
  }, [demoMode, profile, gs?.demoAutoOff, integrations]);

  if (!profile || !setupDone || gs?.hidden) return null;
  const steps = gettingStartedSteps({ integrations, logoUrl, salesTarget, ceoExtras, invited: !!gs?.invited, launched: !!gs?.launched, cloud: supabaseConfigured });
  const done = steps.filter((s) => s.done).length;
  const all = done === steps.length;

  const go = (id: StepId) => {
    const ui = useUI.getState();
    if (id === "shop" || id === "telegram") ui.set({ dialog: "settings", settingsTab: "integrations" });
    else if (id === "logo") ui.set({ dialog: "settings", settingsTab: "office" });
    else if (id === "furnish") ui.set({ dialog: "settings", settingsTab: "ceo" });
    else if (id === "invite") ui.set({ dialog: "settings", settingsTab: "people" });
    else if (id === "launch") ui.set({ dialog: "launch" });
    else if (id === "target") ui.set({ dialog: "dashboard", dashboardTab: "overview" });
  };
  const toggle = () => {
    setOpen(!open);
    try {
      localStorage.setItem(OPEN_KEY, open ? "0" : "1");
    } catch {}
  };
  const hide = () => {
    const st = useOffice.getState();
    st.updateSettings({ gettingStarted: { ...st.settings.gettingStarted, hidden: true } });
  };

  return (
    <section
      aria-label="Getting started"
      className="pointer-events-auto absolute left-[76px] top-[76px] z-20 max-h-[calc(100dvh-180px)] w-[272px] overflow-y-auto rounded-2xl border border-white/60 bg-white/90 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/90"
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white">
          <Rocket className="h-4 w-4" />
        </span>
        <button type="button" onClick={toggle} className="min-w-0 flex-1 text-left" aria-expanded={open}>
          <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">{all ? "You're all set 🎉" : "Getting started"}</div>
          <div className="text-[11px] text-slate-500">
            {done} of {steps.length} done
          </div>
        </button>
        <button type="button" onClick={toggle} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={open ? "Collapse" : "Expand"}>
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <button type="button" onClick={hide} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Hide getting started">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mx-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      {open && (
        <ol className="space-y-0.5 px-2 pb-2 pt-2">
          {steps.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => go(s.id)}
                className={cn("flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-sky-50 dark:hover:bg-slate-800", s.done && "opacity-60")}
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                    s.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 dark:border-slate-600",
                  )}
                >
                  {s.done && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-[12.5px] font-medium text-slate-800 dark:text-slate-100", s.done && "line-through")}>{s.label}</span>
                  {!s.done && <span className="block text-[11px] leading-snug text-slate-500">{s.hint}</span>}
                </span>
              </button>
            </li>
          ))}
          {all && (
            <li className="px-2 pt-1">
              <button type="button" onClick={hide} className="w-full rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                Done — hide this
              </button>
            </li>
          )}
        </ol>
      )}
    </section>
  );
}
