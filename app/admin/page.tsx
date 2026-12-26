"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Search } from "lucide-react";
import { PLANS, type Meter } from "@/lib/billing/plans";
import { cn, timeAgo } from "@/lib/utils";

interface Row {
  id: string;
  name: string;
  owner: string;
  admin: boolean;
  created: string;
  lastSignIn: string | null;
  lastSaved: string | null;
  shops: { provider: string; status: string; name: string | null; lastSync: string | null }[];
  orders7: number;
  plan: keyof typeof PLANS;
  state: string;
  daysLeft: number | null;
  stripeStatus: string | null;
  used: Partial<Record<Meter, number>>;
}

const STATE: Record<string, [string, string]> = {
  paid: ["Paying", "bg-emerald-100 text-emerald-800"],
  trial: ["Trial", "bg-sky-100 text-sky-800"],
  grace: ["Payment failed", "bg-red-100 text-red-800"],
  ended: ["Trial ended", "bg-slate-200 text-slate-700"],
  unpaid: ["Cancelled", "bg-slate-200 text-slate-700"],
  comp: ["Free (given)", "bg-violet-100 text-violet-800"],
};

/** For the people who run OfficeVerse: every customer at a glance. */
export default function AdminPage() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    const r = await fetch("/api/admin", { cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      setRows(j.rows);
      setErr(null);
    } else setErr(j.error ?? `Error ${r.status}`);
    setBusy(false);
  }, []);
  useEffect(() => void load(), [load]);

  const comp = async (id: string, on: boolean) => {
    await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "comp", workspaceId: id, comp: on }) });
    void load();
  };

  const list = useMemo(() => (rows ?? []).filter((r) => !q || `${r.name} ${r.owner} ${r.shops.map((s) => s.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const stats = useMemo(() => {
    const r = rows ?? [];
    const week = Date.now() - 7 * 86400_000;
    return [
      ["Sign-ups", r.length],
      ["New this week", r.filter((x) => Date.parse(x.created) > week).length],
      ["Shop connected", r.filter((x) => x.shops.some((s) => s.status === "connected")).length],
      ["Active this week", r.filter((x) => x.lastSignIn && Date.parse(x.lastSignIn) > week).length],
      ["Paying", r.filter((x) => x.state === "paid" || x.state === "grace").length],
      ["In trial", r.filter((x) => x.state === "trial").length],
    ] as [string, number][];
  }, [rows]);

  return (
    <main className="min-h-dvh bg-slate-50 p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-bold">OfficeVerse admin</h1>
          <Link href="/office" className="text-sm text-sky-700 underline">
            Back to my office
          </Link>
          <button onClick={() => void load()} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
        </div>
        {err && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        {rows && (
          <>
            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
              {stats.map(([k, v]) => (
                <div key={k} className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] text-slate-500">{k}</div>
                  <div className="text-2xl font-bold">{v}</div>
                </div>
              ))}
            </div>
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
              <Search className="h-4 w-4 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shop or email" className="h-10 flex-1 bg-transparent text-sm outline-none" />
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Shop</th>
                    <th className="p-3">Signed up</th>
                    <th className="p-3">Last sign-in</th>
                    <th className="p-3">Shops</th>
                    <th className="p-3">Orders 7d</th>
                    <th className="p-3">Plan</th>
                    <th className="p-3">AI / launches this month</th>
                    <th className="p-3" />
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => {
                    const [label, cls] = STATE[r.state] ?? [r.state, "bg-slate-100"];
                    const lim = PLANS[r.plan]?.limits;
                    return (
                      <tr key={r.id} className="border-b border-slate-100 last:border-0">
                        <td className="p-3">
                          <div className="font-medium">
                            {r.name} {r.admin && <span className="ml-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] text-white">you</span>}
                          </div>
                          <div className="text-xs text-slate-500">{r.owner}</div>
                        </td>
                        <td className="p-3 text-xs text-slate-600">{r.created.slice(0, 10)}</td>
                        <td className="p-3 text-xs text-slate-600">{r.lastSignIn ? timeAgo(r.lastSignIn) : "—"}</td>
                        <td className="p-3 text-xs">
                          {r.shops.length
                            ? r.shops.map((s, i) => (
                                <div key={i} className={s.status === "connected" ? "text-slate-700" : "text-red-600"}>
                                  {s.provider === "shopee" ? "Shopee" : s.provider === "lazada" ? "Lazada" : s.provider} {s.status !== "connected" ? `(${s.status})` : s.lastSync ? `· ${timeAgo(s.lastSync)}` : ""}
                                </div>
                              ))
                            : <span className="text-slate-400">none</span>}
                        </td>
                        <td className="p-3 text-xs">{r.orders7}</td>
                        <td className="p-3">
                          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", cls)}>
                            {label}
                            {r.state === "trial" && r.daysLeft != null ? ` · ${r.daysLeft}d` : r.state === "paid" ? ` · ${PLANS[r.plan]?.name}` : ""}
                          </span>
                        </td>
                        <td className="p-3 text-xs text-slate-600">
                          {r.used.ai ?? 0}
                          {lim && r.state !== "comp" ? `/${lim.ai}` : ""} · {r.used.launch ?? 0}
                          {lim && r.state !== "comp" ? `/${lim.launch}` : ""}
                        </td>
                        <td className="p-3 text-right">
                          {!r.admin && (
                            <button onClick={() => void comp(r.id, r.state !== "comp")} className="text-xs text-sky-700 underline">
                              {r.state === "comp" ? "End free use" : "Give free use"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-slate-500">AI use is counted per chat or task; your Anthropic Console shows the cost.</p>
          </>
        )}
        {!rows && !err && <Loader2 className="h-6 w-6 animate-spin text-slate-400" />}
      </div>
    </main>
  );
}
