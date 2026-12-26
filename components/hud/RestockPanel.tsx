"use client";

import { useMemo, useState } from "react";
import { Copy, MessageCircle, X } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { Button } from "@/components/ui/button";
import { orderMessage, restockOrders, type RestockOrder } from "@/lib/data/restock";
import type { StockItem, StockStatus } from "@/lib/data/stock";

/** Ready-to-send supplier orders for everything that is low or out. */
export function RestockPanel({ levels, stock, onClose }: { levels: StockStatus[]; stock: StockItem[]; onClose: () => void }) {
  const inv = useOffice((s) => s.settings.inventory);
  const shop = useOffice((s) => s.settings.profile?.shop?.name || s.companies[0]?.name || "Our shop");
  const toast = useUI((s) => s.toast);
  const [cover, setCover] = useState(30);
  const orders = useMemo(() => restockOrders(levels, stock, inv, cover), [levels, stock, inv, cover]);
  const [qty, setQty] = useState<Record<string, number>>({});

  const withQty = (o: RestockOrder): RestockOrder => ({
    ...o,
    lines: o.lines.map((l) => {
      const pcs = qty[l.stockId] ?? l.pcs;
      return { ...l, pcs, boxes: l.pcsPerBox ? Math.ceil(pcs / l.pcsPerBox) : null, amount: l.price != null ? Math.round(l.price * pcs * 100) / 100 : null };
    }),
  });

  return (
    <div className="border-b border-slate-100 bg-amber-50/40 px-5 py-3">
      <div className="mb-2 flex items-center gap-2 text-xs">
        <b className="text-[13px] text-slate-800">Restock order</b>
        <label className="ml-2 flex items-center gap-1 text-slate-600">
          Cover
          <select value={cover} onChange={(e) => setCover(Number(e.target.value))} className="h-7 rounded-md border border-slate-200 bg-panel px-1 text-[11px]">
            {[14, 30, 45, 60].map((d) => (
              <option key={d} value={d}>
                {d} days
              </option>
            ))}
          </select>
        </label>
        <button onClick={onClose} className="ml-auto text-slate-400" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>
      {!orders.length && <p className="text-xs text-slate-500">Nothing is low right now.</p>}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {orders.map((raw) => {
          const o = withQty(raw);
          const total = o.lines.every((l) => l.amount != null) ? o.lines.reduce((a, l) => a + (l.amount ?? 0), 0) : null;
          const msg = orderMessage(o, shop);
          return (
            <div key={o.supplier || "none"} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-1.5 flex items-center text-xs">
                <b className="text-slate-800">{o.supplier || "Supplier not set"}</b>
                {total != null && <span className="ml-auto font-semibold text-slate-700">≈ RM {total.toFixed(2)}</span>}
              </div>
              <ul className="space-y-1">
                {o.lines.map((l) => (
                  <li key={l.stockId} className="flex items-center gap-2 text-[11px] text-slate-700">
                    <span className="min-w-0 flex-1 truncate">
                      {l.name}
                      <span className="text-slate-400"> · {l.left} left · {l.perDay.toFixed(1)}/day</span>
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={qty[l.stockId] ?? l.pcs}
                      onChange={(e) => setQty({ ...qty, [l.stockId]: Math.max(1, Math.floor(Number(e.target.value)) || 1) })}
                      className="h-7 w-16 rounded-md border border-slate-200 bg-panel px-1.5 text-right text-[11px]"
                      aria-label={`Pieces of ${l.name}`}
                    />
                    <span className="w-14 text-slate-500">{l.boxes ? `${l.boxes} box` : "pcs"}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 flex-1 text-[11px]"
                  onClick={() => {
                    void navigator.clipboard.writeText(msg);
                    toast("success", "Order copied");
                  }}
                >
                  <Copy /> Copy
                </Button>
                <Button size="sm" className="h-7 flex-1 bg-emerald-600 text-[11px] hover:bg-emerald-700" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank")}>
                  <MessageCircle /> WhatsApp
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      {orders.some((o) => !o.supplier) && <p className="mt-2 text-[11px] text-slate-500">Set the supplier and box size for a SKU in Stock in → SKUs to group orders by supplier.</p>}
    </div>
  );
}
