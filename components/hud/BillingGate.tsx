"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, CreditCard, Loader2, Lock, X } from "lucide-react";
import { supabaseConfigured } from "@/lib/supabase/client";
import { useUI } from "@/lib/store/ui-store";
import { Button } from "@/components/ui/button";
import { METER_LABEL, type Access, type Meter, type Plan, type PlanId } from "@/lib/billing/plans";
import { cn } from "@/lib/utils";

interface BillingInfo {
  enabled: boolean;
  access?: Access & { exempt: boolean };
  used?: Partial<Record<Meter, number>>;
  prices?: Partial<Record<PlanId, { amount: number; currency: string; interval: string }>>;
  plans?: Plan[];
  canManage?: boolean;
  owner?: boolean;
}

/** Open the plan screen from anywhere (Settings, a 402 error…). */
export const openPlans = () => window.dispatchEvent(new Event("ov:plans"));

async function go(body: Record<string, unknown>) {
  const r = await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw new Error(j.error ?? "Couldn't open the payment page.");
  window.location.href = j.url;
}

/** Trial reminder, the plan screen, and the lock when a plan has ended. Does nothing until billing is set up. */
export function BillingGate() {
  const [info, setInfo] = useState<BillingInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useUI((x) => x.toast);

  const load = useCallback(async () => {
    if (!supabaseConfigured) return;
    const r = await fetch("/api/billing", { cache: "no-store" }).catch(() => null);
    if (r?.ok) setInfo((await r.json()) as BillingInfo);
  }, []);

  useEffect(() => {
    void load();
    const q = new URLSearchParams(window.location.search).get("billing");
    if (q === "done") {
      toast("success", "Thank you! Your plan is active.");
      // the webhook may land a moment later
      setTimeout(() => void load(), 4000);
    }
    if (q) {
      const u = new URL(window.location.href);
      u.searchParams.delete("billing");
      window.history.replaceState(null, "", u.toString());
    }
    const onOpen = () => {
      setOpen(true);
      void load();
    };
    window.addEventListener("ov:plans", onOpen);
    const t = setInterval(() => void load(), 30 * 60_000);
    return () => {
      window.removeEventListener("ov:plans", onOpen);
      clearInterval(t);
    };
  }, [load, toast]);

  useEffect(() => {
    if (open && info && (!info.enabled || info.access?.exempt)) {
      toast("info", "No plan needed: this office is free to use.");
      setOpen(false);
    }
  }, [open, info, toast]);

  if (!info?.enabled || !info.access || info.access.exempt) return null;
  const a = info.access;
  const locked = !a.active;

  const pay = async (plan: PlanId) => {
    setBusy(plan);
    setErr(null);
    try {
      await go({ action: "checkout", plan });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };
  const manage = async () => {
    setBusy("portal");
    setErr(null);
    try {
      await go({ action: "portal" });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };

  if (!locked && !open)
    return a.message ? (
      <button
        onClick={() => setOpen(true)}
        className={cn("fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold shadow-lg sm:bottom-4", a.state === "grace" ? "bg-red-600 text-white" : "bg-slate-900 text-white")}
      >
        {a.state === "trial" ? `Trial: ${a.daysLeft} day${a.daysLeft === 1 ? "" : "s"} left` : a.state === "grace" ? "Payment failed" : a.message} · {a.state === "grace" ? "Fix" : "Choose plan"}
      </button>
    ) : null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-3 flex items-start gap-2">
          {locked ? <Lock className="mt-0.5 h-5 w-5 text-slate-700" /> : <CreditCard className="mt-0.5 h-5 w-5 text-slate-700" />}
          <div className="flex-1">
            <div className="text-base font-semibold text-slate-900">{locked ? "Choose a plan to continue" : "Your plan"}</div>
            <div className="text-xs text-slate-500">{a.message ?? (a.state === "trial" ? `Free trial · ${a.daysLeft} days left` : `${a.plan.name} plan`)}</div>
          </div>
          {!locked && (
            <button onClick={() => setOpen(false)} aria-label="Close" className="text-slate-400">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* this month */}
        {!locked && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(Object.keys(METER_LABEL) as Meter[]).map((k) => {
              const u = info.used?.[k] ?? 0;
              const lim = a.plan.limits[k];
              return (
                <div key={k} className="rounded-lg border border-slate-200 p-2.5">
                  <div className="text-[11px] text-slate-500">{METER_LABEL[k]}</div>
                  <div className="text-sm font-semibold text-slate-900">
                    {u} <span className="font-normal text-slate-400">/ {lim}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-100">
                    <div className={cn("h-full", u / lim > 0.9 ? "bg-red-500" : "bg-sky-500")} style={{ width: `${Math.min(100, (u / lim) * 100)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {info.owner ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(info.plans ?? []).map((p) => {
              const price = info.prices?.[p.id];
              const current = a.state !== "trial" && a.plan.id === p.id && a.active;
              return (
                <div key={p.id} className={cn("rounded-xl border p-3", p.id === "pro" ? "border-sky-300 bg-sky-50/50" : "border-slate-200")}>
                  <div className="text-sm font-semibold text-slate-900">{p.name}</div>
                  <div className="text-[11px] text-slate-500">{p.blurb}</div>
                  <div className="my-2 text-xl font-bold text-slate-900">
                    {price ? `${price.currency === "MYR" ? "RM" : price.currency + " "}${price.amount % 1 ? price.amount.toFixed(2) : price.amount}` : "—"}
                    <span className="text-xs font-normal text-slate-500"> / {price?.interval ?? "month"}</span>
                  </div>
                  <ul className="mb-3 space-y-1 text-[11px] text-slate-600">
                    <li>
                      <Check className="mr-1 inline h-3 w-3 text-emerald-600" />
                      {p.limits.ai} AI tasks & chats / month
                    </li>
                    <li>
                      <Check className="mr-1 inline h-3 w-3 text-emerald-600" />
                      {p.limits.launch} product launches / month
                    </li>
                    <li>
                      <Check className="mr-1 inline h-3 w-3 text-emerald-600" />
                      Orders, airway bills, sales & profit
                    </li>
                  </ul>
                  <Button className="w-full" size="sm" variant={current ? "outline" : "default"} disabled={!!busy || current} onClick={() => void pay(p.id)}>
                    {busy === p.id && <Loader2 className="h-4 w-4 animate-spin" />} {current ? "Current plan" : "Choose"}
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Ask the office owner to choose a plan.</p>
        )}
        {info.owner && info.canManage && (
          <button onClick={() => void manage()} disabled={!!busy} className="mt-3 w-full text-center text-xs font-medium text-sky-700 underline">
            {busy === "portal" ? "Opening…" : "Change card, see invoices or cancel"}
          </button>
        )}
        {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
        <p className="mt-3 text-center text-[10px] text-slate-400">Paid securely by card through Stripe. Cancel any time.</p>
      </div>
    </div>
  );
}
