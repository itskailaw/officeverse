"use client";

import { create } from "zustand";
import { useEffect, useState } from "react";
import { ExternalLink, Loader2, X } from "lucide-react";
import { undercut, type Offer } from "@/lib/data/pricewatch";
import type { Watched, WatchMap } from "@/lib/integrations/pricewatch";
import { cn, timeAgo } from "@/lib/utils";

const useWatch = create<{ map: WatchMap | null; loaded: boolean; load: () => Promise<void>; put: (k: string, w: Watched) => void }>((set, get) => ({
  map: null,
  loaded: false,
  async load() {
    if (get().loaded) return;
    set({ loaded: true });
    const r = await fetch("/api/prices/watch", { cache: "no-store" }).catch(() => null);
    if (r?.ok) set({ map: ((await r.json()) as { watches: WatchMap }).watches });
  },
  put: (k, w) => set({ map: { ...(get().map ?? {}), [k]: w } }),
}));

const RM = (n: number) => `RM ${n.toFixed(2)}`;

/** Under a product in Prices & margin: what rivals charge (from a web search), and a weekly watch. */
export function RivalPrices({ id, product, variation, ours }: { id: string; product: string; variation?: string; ours: number }) {
  const { map, load, put } = useWatch();
  const w = map?.[id];
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => void load(), [load]);

  const check = async () => {
    setBusy(true);
    setErr(null);
    const r = await fetch("/api/prices/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: id, product, variation, ours }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      put(id, j.result);
      setOpen(true);
    } else setErr(j.error ?? "Search failed");
    setBusy(false);
  };
  const toggleWatch = async () => {
    if (!w) return;
    put(id, { ...w, watch: !w.watch });
    await fetch("/api/prices/watch", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: id, watch: !w.watch }) });
  };

  const u = w ? undercut(w) : null;
  return (
    <div className="relative pl-3 text-[10.5px]">
      {busy ? (
        <span className="inline-flex items-center gap-1 text-slate-500">
          <Loader2 className="h-3 w-3 animate-spin" /> Searching…
        </span>
      ) : w ? (
        <button onClick={() => setOpen((x) => !x)} className={cn("underline decoration-dotted", u && u.gap >= 0.1 ? "text-red-700" : "text-slate-500")}>
          {w.offers.length ? (u ? `Rivals from ${RM(u.offer.price)} (−${Math.round(u.gap * 100)}%)` : `Rivals from ${RM(w.offers[0].price)}`) : "No rivals found"}
        </button>
      ) : (
        <button onClick={() => void check()} className="text-sky-700 underline decoration-dotted">
          Rivals
        </button>
      )}
      {err && <span className="ml-1 text-red-600">{err}</span>}
      {open && w && (
        <div className="absolute left-3 top-5 z-30 w-80 rounded-xl bg-panel p-3 text-xs shadow-xl ring-1 ring-slate-200">
          <div className="mb-1 flex items-center gap-1">
            <b className="text-slate-800">Rivals</b>
            <span className="text-slate-400">· you {RM(w.ours)} · {timeAgo(w.at)}</span>
            <button onClick={() => setOpen(false)} className="ml-auto text-slate-400" aria-label="Close">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {w.offers.length ? (
            <ul className="space-y-1">
              {w.offers.map((o: Offer, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className={cn("w-16 shrink-0 font-semibold tabular-nums", o.price < w.ours ? "text-red-700" : "text-slate-700")}>{RM(o.price)}</span>
                  <span className="min-w-0 flex-1 truncate text-slate-600" title={o.title}>
                    {o.shop || o.title}
                    {o.sold ? <span className="text-slate-400"> · {o.sold}</span> : null}
                  </span>
                  {o.url && (
                    <a href={o.url} target="_blank" rel="noreferrer noopener" className="text-sky-700" aria-label="Open listing">
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-slate-500">Nothing comparable found.</p>
          )}
          {w.note && <p className="mt-1.5 text-[10.5px] text-slate-500">{w.note}</p>}
          <p className="mt-1.5 text-[10px] text-slate-400">From a web search; open the links to check before changing your price.</p>
          <div className="mt-2 flex items-center gap-3">
            <label className="flex items-center gap-1 text-slate-700">
              <input type="checkbox" checked={!!w.watch} onChange={() => void toggleWatch()} /> Check every Monday
            </label>
            <button onClick={() => void check()} className="ml-auto text-sky-700 underline">
              Search again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
