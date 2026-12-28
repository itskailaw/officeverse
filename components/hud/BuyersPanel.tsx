"use client";

// "Where your buyers are": orders by delivery state and city, East Malaysia share and repeat buyers.
// Built from the state, city and postcode of each order only — no names, phones or street addresses.

import { useCallback, useEffect, useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { formatMYR } from "@/lib/data/demo";
import { buyerSummary, EAST, type BuyerSummary } from "@/lib/data/buyers";
import { cn } from "@/lib/utils";

type Stats = { asked: number; returned: number; state: number; city: number; postcode: number; masked: number; error?: string | null };
type Data = BuyerSummary & { days: number; backfilled?: boolean; platforms?: Record<string, { orders: number; located: number }>; stats?: Record<string, Stats> | null };

const SAMPLE_SPLIT: [string, string, string, number, number][] = [
  ["Selangor", "Shah Alam", "Petaling Jaya", 31, 62], ["Kuala Lumpur", "Cheras", "Setapak", 18, 71], ["Johor", "Johor Bahru", "Batu Pahat", 12, 55],
  ["Penang", "George Town", "Bukit Mertajam", 8, 58], ["Sabah", "Kota Kinabalu", "Sandakan", 6, 84], ["Sarawak", "Kuching", "Miri", 6, 79],
  ["Perak", "Ipoh", "Taiping", 5, 49], ["Negeri Sembilan", "Seremban", "Nilai", 4, 52], ["Kedah", "Alor Setar", "Sungai Petani", 3, 47],
  ["Melaka", "Melaka", "Alor Gajah", 3, 50], ["Pahang", "Kuantan", "Temerloh", 2, 61], ["Kelantan", "Kota Bharu", "Pasir Mas", 2, 45],
];
function sample(days: number): Data {
  const rows = SAMPLE_SPLIT.flatMap(([state, city, town, n, avg], i) =>
    Array.from({ length: n * 4 }, (_, k) => ({
      amount: avg + ((k * 7) % 20) - 10,
      geo: { state, city: k % 3 === 2 ? town : city, postcode: null },
      buyer: `b${i}-${k % (n * 3)}`,
      items: [{ name: k % 2 ? "Bamboo chopping board" : "Glass food container", qty: 1 }],
    })),
  );
  return { days, ...buyerSummary(rows), backfilled: true };
}

const pct = (x: number | null | undefined) => (x == null ? "—" : `${Math.round(x * 100)}%`);

export function BuyersPanel() {
  const demo = useOffice((s) => s.settings.demoMode);
  const [days, setDays] = useState(90);
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [filling, setFilling] = useState(false);

  const load = useCallback(async () => {
    if (demo) return setD(sample(days));
    setErr(null);
    try {
      const r = await fetch(`/api/business/buyers?days=${days}`, { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Couldn't load");
      setD(j);
      return j as Data;
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }, [days, demo]);

  useEffect(() => {
    void (async () => {
      const j = await load();
      // older orders were synced before locations were kept: fill them in, a part at a time
      if (j && !j.backfilled) {
        setFilling(true);
        for (let i = 0; i < 10; i++) {
          const r = await fetch("/api/business/buyers", { method: "POST" }).then((x) => x.json()).catch(() => null);
          if (!r || r.error || r.done) break;
        }
        setFilling(false);
        await load();
      }
    })();
  }, [load]);

  if (err) return <div className="rounded-2xl bg-panel p-6 text-sm text-red-600 ring-1 ring-slate-200">{err}</div>;
  if (!d) return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>;

  const max = d.states[0]?.orders ?? 1;
  const top = d.states[0];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <div className="text-lg font-bold text-slate-900">Where your buyers are</div>
          <div className="text-xs text-slate-500">
            {d.located} of {d.orders} orders · last {d.days} days{demo && " · sample"}
          </div>
        </div>
        {filling && (
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Adding older orders…
          </span>
        )}
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
          {[30, 90, 365].map((n) => (
            <button key={n} onClick={() => setDays(n)} className={cn("rounded-md px-2.5 py-1", days === n ? "bg-panel text-slate-900 shadow-sm" : "text-slate-500")}>
              {n === 365 ? "1 year" : `${n} days`}
            </button>
          ))}
        </div>
      </div>

      {!d.states.length ? (
        <div className="rounded-2xl bg-panel p-8 text-center text-sm text-slate-500 ring-1 ring-slate-200">
          <MapPin className="mx-auto mb-2 h-6 w-6 text-slate-300" />
          {filling ? "Looking up where your orders went…" : "No locations yet. They appear as orders sync."}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Kpi label="Top state" value={top?.state ?? "—"} sub={top ? `${pct(top.share)} of orders` : undefined} />
            <Kpi label="East Malaysia" value={pct(d.eastShare)} sub="Sabah, Sarawak, Labuan" />
            <Kpi label="Repeat buyers" value={pct(d.repeatShare)} sub={d.repeatShare == null ? "Shopee only" : "bought 2+ times"} />
            <Kpi label="Best basket" value={[...d.states].filter((s) => s.orders >= 5).sort((a, b) => b.avg - a.avg)[0]?.state ?? "—"} sub="highest average order" />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <div className="rounded-2xl bg-panel p-4 ring-1 ring-slate-200">
              <div className="mb-3 text-sm font-semibold text-slate-900">By state</div>
              <div className="space-y-2.5">
                {d.states.map((s) => (
                  <div key={s.state}>
                    <div className="flex items-baseline gap-2 text-sm">
                      <span className="font-medium text-slate-800">{s.state}</span>
                      <span className="ml-auto tabular-nums text-slate-900">{pct(s.share)}</span>
                      <span className="w-24 text-right tabular-nums text-xs text-slate-500">{formatMYR(s.sales)}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={cn("h-full rounded-full", EAST.has(s.state) ? "bg-amber-400" : "bg-sky-500")} style={{ width: `${(s.orders / max) * 100}%` }} />
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-500">
                      {s.orders} orders · avg {formatMYR(s.avg)}
                      {s.top ? ` · top: ${s.top}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-panel p-4 ring-1 ring-slate-200">
              <div className="mb-3 text-sm font-semibold text-slate-900">Top towns</div>
              <ol className="space-y-2">
                {d.cities.map((c, i) => (
                  <li key={`${c.city}|${c.state}`} className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-right text-xs tabular-nums text-slate-400">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium text-slate-800">{c.city}</span>
                      {c.state && <span className="text-xs text-slate-500"> · {c.state}</span>}
                    </span>
                    <span className="tabular-nums text-slate-700">{c.orders}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">From the delivery state and town of each order. Shopee and Lazada don&apos;t share buyers&apos; age or gender.</p>
          {d.located < d.orders && d.platforms && <Coverage d={d} />}
        </>
      )}
    </div>
  );
}

/** Which shop's orders have no location, and what the marketplace sent back (counts only). */
function Coverage({ d }: { d: Data }) {
  return (
    <details className="rounded-xl bg-panel p-3 text-[11px] text-slate-600 ring-1 ring-slate-200">
      <summary className="cursor-pointer font-semibold text-slate-700">Why some orders have no location</summary>
      <ul className="mt-2 space-y-1">
        {Object.entries(d.platforms ?? {}).map(([p, v]) => {
          const st = d.stats?.[p];
          return (
            <li key={p}>
              <b className="capitalize">{p}</b>: {v.located} of {v.orders} located
              {st && st.asked > 0 && ` · checked ${st.asked}, got ${st.returned} addresses (state ${st.state}, town ${st.city}, postcode ${st.postcode}, hidden ${st.masked})`}
              {st?.error && <span className="text-red-600"> · {st.error}</span>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-panel p-4 ring-1 ring-slate-200">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 truncate text-xl font-bold text-slate-900">{value}</div>
      {sub && <div className="truncate text-[11px] text-slate-500">{sub}</div>}
    </div>
  );
}
