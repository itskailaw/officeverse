"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BellRing, CheckCircle2, ChevronRight } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { artidesSummary, amareSummary } from "@/lib/data/business";
import { invoiceTotal, uninvoiced } from "@/lib/data/inventory";
import { needsYou, type NeedGo } from "@/lib/data/needs-you";
import { openTracker } from "./BusinessTracker";
import { cn } from "@/lib/utils";

const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());

// items running low, from the stock API (refreshed every 10 minutes)
export function useLowStock() {
  const [n, setN] = useState<number | undefined>(undefined);
  useEffect(() => {
    let dead = false;
    const load = () =>
      fetch("/api/stock", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { levels?: { level: string }[] } | null) => !dead && j?.levels && setN(j.levels.filter((l) => l.level === "low" || l.level === "out").length))
        .catch(() => {});
    void load();
    const t = setInterval(load, 10 * 60_000);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, []);
  return n;
}

const recentFailed = <T extends { id: string; status: string; createdAt: string; updatedAt?: string }>(tasks: T[], since: number) =>
  tasks.filter((t) => t.status === "failed" && Date.parse(t.updatedAt ?? t.createdAt) > since);

/** Clear the failed tasks from the list: only tasks that fail after this show up again. */
export function clearFailedTasks() {
  const st = useOffice.getState();
  const ids = st.tasks.filter((t) => t.status === "failed").map((t) => t.id);
  const keep = [...new Set([...(st.settings.clearedFailedTasks ?? []), ...ids])].slice(-300);
  st.updateSettings({ clearedFailedTasks: keep });
}

/** Everything waiting on you, in one list. */
export function useNeedsYou() {
  const summary = useLive((s) => s.summary);
  const approvals = useOffice((s) => s.approvals);
  const tasks = useOffice((s) => s.tasks);
  const inventory = useOffice((s) => s.settings.inventory);
  const artides = useOffice((s) => s.settings.artides);
  const amare = useOffice((s) => s.settings.amare);
  const cleared = useOffice((s) => s.settings.clearedFailedTasks);
  const lowStock = useLowStock();
  return useMemo(() => {
    const today = klToday();
    const as = artides && (artides.projects.length || artides.quotes.length) ? artidesSummary(artides, today) : null;
    const ms = amare && amare.jobs.length ? amareSummary(amare, today) : null;
    const weekAgo = Date.now() - 3 * 86400_000;
    return needsYou({
      pack: summary ? { toProcess: summary.toPack.readyToShip, toShip: summary.toPack.processed, urgent: summary.toPack.urgent } : null,
      approvals: approvals.filter((a) => a.status === "pending").length,
      unpaidInvoices: (inventory?.invoices ?? []).filter((i) => !i.paid).map((i) => ({ no: i.no, supplier: i.supplier, total: invoiceTotal(i) })),
      uninvoicedDeliveries: inventory ? uninvoiced(inventory).length : 0,
      lowStock,
      adsBalance: summary?.ads.shopee?.balance ?? null,
      artidesOverdue: as?.overdueMilestones ?? 0,
      followUpsDue: as?.followUpsDue.length ?? 0,
      amareOverdue: ms?.overdue.length ?? 0,
      failedTasks: recentFailed(tasks, weekAgo).filter((t) => !(cleared ?? []).includes(t.id)).length,
    });
  }, [summary, approvals, tasks, inventory, artides, amare, lowStock, cleared]);
}

/** Jump to the screen that deals with an item. */
export function goTo(go: NeedGo) {
  const ui = useUI.getState();
  const stock = (section: string, tab?: string) => {
    try {
      sessionStorage.setItem("ov:stock-section", section);
      if (tab) sessionStorage.setItem("ov:stockin-tab", tab);
    } catch {}
    ui.set({ dialog: "stock" });
  };
  switch (go) {
    case "process":
    case "ship":
      return ui.set({ dialog: "fulfil", fulfilStage: go });
    case "approvals":
      return ui.set({ dialog: "dashboard", dashboardTab: "approvals" });
    case "tasks":
      return ui.set({ dialog: "dashboard", dashboardTab: "tasks" });
    case "ads":
      return ui.set({ dialog: "dashboard", dashboardTab: "overview" });
    case "invoices":
      return stock("in", "invoice");
    case "stockin":
      return stock("in", "in");
    case "stock":
      return stock("levels");
    case "artides":
      return openTracker("projects");
    case "quotes":
      return openTracker("quotes");
    case "amare":
      return openTracker("jobs");
  }
}

const TONE = { red: "bg-red-500", amber: "bg-amber-500", sky: "bg-sky-500" };

/** Top-bar pill: "Needs you · 5", opening the list. */
export function NeedsYouButton() {
  const items = useNeedsYou();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const urgent = items.some((i) => i.tone === "red");
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={items.length ? "Things waiting on you" : "Nothing waiting on you"}
        aria-expanded={open}
        className={cn(
          "flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition",
          items.length ? (urgent ? "bg-red-600 text-white shadow-[0_6px_16px_-6px_rgba(220,38,38,.7)] hover:bg-red-700" : "bg-amber-500 text-white hover:bg-amber-600") : "text-slate-600 hover:bg-slate-100",
        )}
      >
        {items.length ? <BellRing className={cn("h-3.5 w-3.5", urgent && "ov-bounce")} /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
        <span className="hidden sm:inline">{items.length ? "Needs you" : "All clear"}</span>
        {items.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/25 px-1 text-[11px] tabular-nums">{items.length}</span>}
      </button>
      {open && (
        <div className="ov-hudglass ov-pop absolute right-0 top-[calc(100%+8px)] z-50 w-[min(360px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-panel shadow-2xl" style={{ animationDuration: "0.2s" }}>
          <div className="border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900">Needs you {items.length > 0 && <span className="font-normal text-slate-500">· {items.length}</span>}</div>
          {!items.length ? (
            <div className="px-4 py-8 text-center text-sm text-slate-600">
              <div className="mb-1 text-2xl">✨</div>
              All clear — nothing waiting on you.
            </div>
          ) : (
            <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
              {items.map((it) => (
                <li key={it.id} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      goTo(it.go);
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                  >
                    <span className="relative text-lg leading-none">
                      {it.icon}
                      <span className={cn("absolute -right-1 -top-0.5 h-2 w-2 rounded-full ring-2 ring-white", TONE[it.tone])} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-slate-900">{it.title}</span>
                      {it.sub && <span className="block truncate text-[11px] text-slate-500">{it.sub}</span>}
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                  {it.clearable && (
                    <button
                      type="button"
                      onClick={() => {
                        clearFailedTasks();
                        useUI.getState().toast("success", "Cleared — only new failures will show here");
                      }}
                      title="Clear these from the list (new failures will still show)"
                      className="mr-3 shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
                    >
                      Clear
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
