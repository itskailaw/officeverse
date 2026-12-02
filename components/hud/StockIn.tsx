"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Download, FileText, PackagePlus, Plus, Printer, Trash2 } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { emptyInventory, invoiceLines, invoiceOf, invoiceTotal, lineAmount, nextInvoiceNo, receiptTotal, toPcs, uninvoiced, type Inventory, type InvoiceLine, type InvSku, type Receipt, type ReceiptLine, type SupplierInvoice, type Unit } from "@/lib/data/inventory";

const RM = (n: number) => `RM ${n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
const monthLabel = (m: string) => new Date(`${m}-15T12:00:00+08:00`).toLocaleDateString("en-MY", { month: "long", year: "numeric" });
const inp = "h-8 rounded-md border border-slate-200 bg-panel px-2 text-xs text-slate-800";

function useInventory() {
  const saved = useOffice((s) => s.settings.inventory);
  const update = useOffice((s) => s.updateSettings);
  const inv = useMemo<Inventory>(() => saved ?? emptyInventory(), [saved]);
  const save = (next: Inventory) => update({ inventory: next });
  return { inv, save };
}

type Draft = { sku: string; qty: string; unit: Unit; price: string; perBox: string };
const blankLine = (): Draft => ({ sku: "", qty: "", unit: "pcs", price: "", perBox: "" });

/** Priya's stock-in book: record deliveries (pcs or boxes), monthly supplier invoices, SKU prices. */
export function StockIn() {
  const { inv, save } = useInventory();
  const toast = useUI((s) => s.toast);
  const [tab, setTab] = useState<"in" | "invoice" | "skus">("in");
  const notInvoiced = uninvoiced(inv).length;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex gap-1 border-b border-slate-100 px-5 py-2">
        {(
          [
            ["in", "Record stock in"],
            ["invoice", "Invoices"],
            ["skus", "SKUs & prices"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={cn("rounded-lg px-3 py-1.5 text-xs font-medium", tab === v ? "bg-navy text-white" : "text-slate-600 hover:bg-slate-100")}>
            {l}
            {v === "invoice" && notInvoiced > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">{notInvoiced}</span>}
          </button>
        ))}
      </div>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-5">
        {tab === "in" && <RecordIn inv={inv} save={save} toast={toast} />}
        {tab === "invoice" && <Invoices inv={inv} save={save} toast={toast} />}
        {tab === "skus" && <SkuTable inv={inv} save={save} />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ record stock in
function RecordIn({ inv, save, toast }: { inv: Inventory; save: (i: Inventory) => void; toast: (k: "success" | "error" | "info", t: string) => void }) {
  const [date, setDate] = useState(klToday());
  const [supplier, setSupplier] = useState(inv.suppliers[0] ?? "");
  const [ref, setRef] = useState("");
  const [lines, setLines] = useState<Draft[]>([blankLine(), blankLine(), blankLine()]);
  const skuOf = (code: string) => inv.skus.find((s) => s.sku.toLowerCase() === code.trim().toLowerCase());
  const calc = lines.map((l) => {
    const s = skuOf(l.sku);
    const qty = Number(l.qty);
    const perBox = l.perBox === "" ? s?.pcsPerBox : Number(l.perBox);
    const pcs = l.sku.trim() && qty > 0 ? toPcs(qty, l.unit, perBox) : 0;
    const price = l.price === "" ? (s?.price ?? 0) : Number(l.price);
    return { ...l, s, pcs, perBoxNum: perBox, priceNum: Number.isFinite(price) ? price : 0 };
  });
  const filled = calc.filter((l) => l.sku.trim() && Number(l.qty) > 0).map((l) => ({ ...l, sku: l.s?.sku ?? l.sku.trim() }));
  const total = filled.reduce((a, l) => a + (l.pcs ?? 0) * l.priceNum, 0);
  const setLine = (i: number, p: Partial<Draft>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)));

  const submit = () => {
    if (!supplier.trim()) return toast("error", "Enter the supplier name");
    if (!filled.length) return toast("error", "Add at least one SKU and quantity");
    const noBox = filled.find((l) => l.pcs === null);
    if (noBox) return toast("error", `Enter how many pcs are in one box of ${noBox.sku}`);
    const r: Receipt = {
      id: `rc-${Date.now().toString(36)}`,
      date,
      supplier: supplier.trim(),
      ref: ref.trim() || undefined,
      lines: filled.map<ReceiptLine>((l) => ({ sku: l.sku, qty: Number(l.qty), unit: l.unit, pcs: l.pcs ?? 0, price: l.priceNum })),
    };
    // remember new suppliers and the latest price per SKU
    const suppliers = inv.suppliers.includes(r.supplier) ? inv.suppliers : [...inv.suppliers, r.supplier];
    // items typed in that aren't on the SKU list yet are added to it
    const known = new Set(inv.skus.map((s) => s.sku));
    const added = [...new Set(r.lines.map((l) => l.sku).filter((k) => !known.has(k)))].map<InvSku>((sku) => ({ sku }));
    const skus = [...inv.skus, ...added].map((s) => {
      const l = r.lines.find((x) => x.sku === s.sku);
      const box = filled.find((x) => x.sku === s.sku && x.unit === "box" && x.perBoxNum && x.perBoxNum > 0)?.perBoxNum;
      return l ? { ...s, price: l.price || s.price, supplier: s.supplier ?? r.supplier, pcsPerBox: box ?? s.pcsPerBox, unit: l.unit } : s;
    });
    save({ ...inv, suppliers, skus, receipts: [...inv.receipts, r] });
    toast("success", `Stock in saved — ${r.lines.reduce((a, l) => a + l.pcs, 0)} pcs from ${r.supplier} (${RM(receiptTotal(r))}). Make an invoice under Invoices when you're ready.`);
    setLines([blankLine(), blankLine(), blankLine()]);
    setRef("");
  };

  const recent = [...inv.receipts].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 15);
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <PackagePlus className="h-4 w-4 text-sky-600" /> New stock received
        </div>
        <div className="mb-3 grid gap-2 sm:grid-cols-3">
          <label className="text-[11px] font-medium text-slate-600">
            Date received
            <input type="date" value={date} max={klToday()} onChange={(e) => setDate(e.target.value || klToday())} className={cn(inp, "mt-1 w-full")} />
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Supplier
            <input list="ov-suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. ABC Trading" className={cn(inp, "mt-1 w-full")} />
            <datalist id="ov-suppliers">
              {inv.suppliers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            DO / invoice no. (optional)
            <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. DO-10233" className={cn(inp, "mt-1 w-full")} />
          </label>
        </div>
        <datalist id="ov-skus">
          {inv.skus.map((s) => (
            <option key={s.sku} value={s.sku}>
              {s.name ?? ""}
            </option>
          ))}
        </datalist>
        <table className="w-full text-xs">
          <thead className="text-[10px] uppercase tracking-wide text-slate-500">
            <tr>
              <th className="pb-1 text-left font-medium">SKU</th>
              <th className="pb-1 text-left font-medium">Quantity</th>
              <th className="pb-1 text-left font-medium">Unit</th>
              <th className="pb-1 text-right font-medium">= Pcs</th>
              <th className="pb-1 text-right font-medium">RM / pc</th>
              <th className="pb-1 text-right font-medium">Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {calc.map((l, i) => (
              <tr key={i}>
                <td className="py-1 pr-2">
                  <input
                    list="ov-skus"
                    value={l.sku}
                    onChange={(e) => setLine(i, { sku: e.target.value, price: "", perBox: "", unit: skuOf(e.target.value)?.unit ?? l.unit })}
                    placeholder="Pick or type SKU"
                    className={cn(inp, "w-40", l.sku.trim() && !l.s && "border-sky-300")}
                    title={l.sku.trim() && !l.s ? "New item — it will be added to your SKU list" : undefined}
                  />
                  {l.sku.trim() && !l.s && <div className="mt-0.5 text-[10px] text-sky-600">new item</div>}
                </td>
                <td className="py-1 pr-2">
                  <input type="number" min={0} inputMode="decimal" value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className={cn(inp, "w-20")} />
                </td>
                <td className="py-1 pr-2">
                  <div className="inline-flex rounded-md border border-slate-200 p-0.5">
                    {(["pcs", "box"] as const).map((u) => (
                      <button type="button" key={u} onClick={() => setLine(i, { unit: u })} className={cn("rounded px-2 py-0.5 text-[11px] font-medium", l.unit === u ? "bg-sky-500 text-white" : "text-slate-500")}>
                        {u}
                      </button>
                    ))}
                  </div>
                  {l.unit === "box" && (
                    <label className="ml-1 inline-flex items-center gap-1 text-[10px] text-slate-500">
                      ×
                      <input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={l.perBox === "" ? (l.s?.pcsPerBox ?? "") : l.perBox}
                        onChange={(e) => setLine(i, { perBox: e.target.value })}
                        placeholder="pcs"
                        className={cn(inp, "h-7 w-14 px-1 text-[11px]", !l.perBoxNum && Number(l.qty) > 0 && "border-amber-400")}
                        aria-label="Pieces in one box"
                      />
                      pcs/box
                    </label>
                  )}
                </td>
                <td className={cn("py-1 pr-2 text-right tabular-nums", l.pcs === null ? "text-amber-700" : "text-slate-700")}>{l.pcs === null ? "pcs/box?" : l.pcs || ""}</td>
                <td className="py-1 pr-2 text-right">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={l.price === "" ? (l.s?.price ?? "") : l.price}
                    onChange={(e) => setLine(i, { price: e.target.value })}
                    placeholder="0.00"
                    className={cn(inp, "w-20 text-right")}
                  />
                </td>
                <td className="py-1 text-right font-medium tabular-nums text-slate-900">{l.sku.trim() && Number(l.qty) > 0 && l.pcs ? RM(l.pcs * l.priceNum) : ""}</td>
                <td className="py-1 pl-1 text-right">
                  {lines.length > 1 && (
                    <button onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="text-slate-300 hover:text-red-600" aria-label="Remove line">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, blankLine()])}>
            <Plus /> Add line
          </Button>
          <span className="ml-auto text-sm font-semibold text-slate-900">Total {RM(total)}</span>
          <Button size="sm" onClick={submit}>
            <CheckCircle2 /> Save stock in
          </Button>
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold text-slate-700">Recent stock in</div>
        {!recent.length ? (
          <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">Nothing recorded yet — save your first delivery above.</p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {recent.map((r) => (
              <div key={r.id} className="flex items-start gap-3 px-3 py-2 text-xs">
                <div className="w-20 shrink-0 tabular-nums text-slate-500">{new Date(`${r.date}T12:00:00+08:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}</div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">
                    {r.supplier}
                    {r.ref && <span className="ml-1 font-normal text-slate-500">· {r.ref}</span>}
                  </div>
                  <div className="text-slate-600">{r.lines.map((l) => `${l.sku} ${l.unit === "box" ? `${l.qty} box (${l.pcs} pcs)` : `${l.pcs} pcs`}`).join(" · ")}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-semibold tabular-nums text-slate-900">{RM(receiptTotal(r))}</div>
                  {invoiceOf(inv, r.id) ? (
                    <div className="text-[10px] font-medium text-emerald-700">on {invoiceOf(inv, r.id)!.no}</div>
                  ) : (
                    <div className="text-[10px] font-medium text-amber-700">not invoiced</div>
                  )}
                </div>
                <button
                  onClick={() => {
                    const on = invoiceOf(inv, r.id);
                    if (on) return alert(`This delivery is on invoice ${on.no}. Delete that invoice first (Invoices tab), then you can delete the delivery.`);
                    if (!confirm(`Delete the ${r.supplier} stock in on ${r.date}?`)) return;
                    save({ ...inv, receipts: inv.receipts.filter((x) => x.id !== r.id) });
                  }}
                  className="shrink-0 text-slate-300 hover:text-red-600"
                  aria-label="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ invoices (made separately from stock in)
type Toast = (k: "success" | "error" | "info", t: string) => void;

function Invoices({ inv, save, toast }: { inv: Inventory; save: (i: Inventory) => void; toast: Toast }) {
  const [view, setView] = useState<string | null>(null);
  const invoices = [...(inv.invoices ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
  const open = invoices.find((i) => i.id === view);
  if (view === "new") return <NewInvoice inv={inv} save={save} toast={toast} onDone={(id) => setView(id)} onCancel={() => setView(null)} />;
  if (open) return <InvoiceDoc inv={inv} save={save} invoice={open} onBack={() => setView(null)} />;

  const pending = uninvoiced(inv);
  const bySup = new Map<string, { n: number; total: number }>();
  for (const r of pending) {
    const x = bySup.get(r.supplier) ?? { n: 0, total: 0 };
    bySup.set(r.supplier, { n: x.n + 1, total: x.total + receiptTotal(r) });
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-xs text-slate-600">Saving stock in doesn&apos;t make an invoice. Make one here when you&apos;re ready — pick the deliveries to include and key in any extra lines.</p>
        <Button size="sm" onClick={() => setView("new")}>
          <Plus /> New invoice
        </Button>
      </div>
      {bySup.size > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="mb-1 font-semibold">Deliveries not on an invoice yet</div>
          {[...bySup].map(([sup, x]) => (
            <div key={sup}>
              {sup}: {x.n} deliver{x.n === 1 ? "y" : "ies"} · {RM(x.total)}
            </div>
          ))}
        </div>
      )}
      {!invoices.length ? (
        <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">No invoices yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {invoices.map((i) => (
            <button key={i.id} onClick={() => setView(i.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs hover:bg-slate-50">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900">
                  {i.no} <span className="font-normal text-slate-500">· {i.supplier}</span>
                </div>
                <div className="text-slate-500">
                  {new Date(`${i.date}T12:00:00+08:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })} · {i.lines.length} line{i.lines.length === 1 ? "" : "s"}
                </div>
              </div>
              <div className="text-right">
                <div className="font-semibold tabular-nums text-slate-900">{RM(invoiceTotal(i))}</div>
                {i.paid ? <div className="text-[10px] font-bold text-emerald-700">PAID</div> : <div className="text-[10px] font-medium text-amber-700">Unpaid</div>}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type ManualDraft = { sku: string; desc: string; pcs: string; price: string };
const blankManual = (): ManualDraft => ({ sku: "", desc: "", pcs: "", price: "" });

function NewInvoice({ inv, save, toast, onDone, onCancel }: { inv: Inventory; save: (i: Inventory) => void; toast: Toast; onDone: (id: string) => void; onCancel: () => void }) {
  const pending = uninvoiced(inv);
  const suppliers = [...new Set([...pending.map((r) => r.supplier), ...inv.suppliers])];
  const [supplier, setSupplier] = useState(suppliers[0] ?? "");
  const [date, setDate] = useState(klToday());
  const [no, setNo] = useState("");
  const [skip, setSkip] = useState<Set<string>>(new Set());
  const [manual, setManual] = useState<ManualDraft[]>([]);
  const deliveries = uninvoiced(inv, supplier.trim());
  const chosen = deliveries.filter((r) => !skip.has(r.id));
  const manualLines: InvoiceLine[] = manual.map((m) => ({ sku: m.sku, desc: m.desc.trim() || undefined, pcs: Number(m.pcs) || 0, price: Number(m.price) || 0 }));
  const lines = invoiceLines(chosen, manualLines, inv.skus);
  const total = invoiceTotal({ lines });
  const autoNo = nextInvoiceNo(inv, date);
  const setM = (i: number, p: Partial<ManualDraft>) => setManual((ms) => ms.map((m, j) => (j === i ? { ...m, ...p } : m)));

  const create = () => {
    const sup = supplier.trim();
    if (!sup) return toast("error", "Choose or type the supplier");
    if (!lines.length) return toast("error", "Tick at least one delivery or add a line");
    const number = no.trim() || autoNo;
    if ((inv.invoices ?? []).some((i) => i.no === number)) return toast("error", `Invoice ${number} already exists`);
    const invoice: SupplierInvoice = { id: `iv-${Date.now().toString(36)}`, no: number, supplier: sup, date, receiptIds: chosen.map((r) => r.id), lines };
    save({ ...inv, suppliers: inv.suppliers.includes(sup) ? inv.suppliers : [...inv.suppliers, sup], invoices: [...(inv.invoices ?? []), invoice] });
    toast("success", `Invoice ${number} created — ${RM(total)}`);
    onDone(invoice.id);
  };

  return (
    <div className="space-y-4">
      <button onClick={onCancel} className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-3.5 w-3.5" /> Invoices
      </button>
      <div className="rounded-2xl border border-slate-200 p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-sky-600" /> New invoice
        </div>
        <div className="mb-4 grid gap-2 sm:grid-cols-3">
          <label className="text-[11px] font-medium text-slate-600">
            Supplier
            <input
              list="ov-inv-suppliers"
              value={supplier}
              onChange={(e) => {
                setSupplier(e.target.value);
                setSkip(new Set());
              }}
              placeholder="e.g. BOTORU"
              className={cn(inp, "mt-1 w-full")}
            />
            <datalist id="ov-inv-suppliers">
              {suppliers.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Invoice date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value || klToday())} className={cn(inp, "mt-1 w-full")} />
          </label>
          <label className="text-[11px] font-medium text-slate-600">
            Invoice no.
            <input value={no} onChange={(e) => setNo(e.target.value)} placeholder={autoNo} className={cn(inp, "mt-1 w-full")} />
          </label>
        </div>

        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Deliveries to include</div>
        {!deliveries.length ? (
          <p className="mb-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">{supplier.trim() ? `No deliveries from ${supplier.trim()} waiting for an invoice.` : "Choose a supplier."} You can still key in lines below.</p>
        ) : (
          <div className="mb-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {deliveries.map((r) => (
              <label key={r.id} className="flex cursor-pointer items-start gap-2 px-3 py-2 text-xs hover:bg-slate-50">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={!skip.has(r.id)}
                  onChange={(e) =>
                    setSkip((x) => {
                      const n = new Set(x);
                      if (e.target.checked) n.delete(r.id);
                      else n.add(r.id);
                      return n;
                    })
                  }
                />
                <span className="w-20 shrink-0 tabular-nums text-slate-500">{new Date(`${r.date}T12:00:00+08:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}</span>
                <span className="min-w-0 flex-1 text-slate-700">
                  {r.ref && <b className="mr-1">{r.ref}</b>}
                  {r.lines.map((l) => `${l.sku} ×${l.pcs}`).join(", ")}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{RM(receiptTotal(r))}</span>
              </label>
            ))}
          </div>
        )}

        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Extra lines (keyed in by hand)</div>
        {manual.length > 0 && (
          <table className="mb-1 w-full text-xs">
            <thead className="text-[10px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="pb-1 text-left font-medium">SKU / item</th>
                <th className="pb-1 text-left font-medium">Description</th>
                <th className="pb-1 text-left font-medium">Pcs</th>
                <th className="pb-1 text-left font-medium">RM / pc</th>
                <th className="pb-1 text-right font-medium">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {manual.map((m, i) => (
                <tr key={i}>
                  <td className="py-1 pr-2">
                    <input list="ov-skus-inv" value={m.sku} onChange={(e) => setM(i, { sku: e.target.value, price: m.price || String(inv.skus.find((s) => s.sku === e.target.value)?.price ?? "") })} placeholder="e.g. WF or Delivery" className={cn(inp, "w-36")} />
                  </td>
                  <td className="py-1 pr-2">
                    <input value={m.desc} onChange={(e) => setM(i, { desc: e.target.value })} placeholder="optional" className={cn(inp, "w-40")} />
                  </td>
                  <td className="py-1 pr-2">
                    <input type="number" min={0} inputMode="decimal" value={m.pcs} onChange={(e) => setM(i, { pcs: e.target.value })} className={cn(inp, "w-20")} />
                  </td>
                  <td className="py-1 pr-2">
                    <input type="number" min={0} step="0.01" inputMode="decimal" value={m.price} onChange={(e) => setM(i, { price: e.target.value })} placeholder="0.00" className={cn(inp, "w-20 text-right")} />
                  </td>
                  <td className="py-1 text-right font-medium tabular-nums">{Number(m.pcs) > 0 ? RM((Number(m.pcs) || 0) * (Number(m.price) || 0)) : ""}</td>
                  <td className="py-1 pl-1 text-right">
                    <button onClick={() => setManual((ms) => ms.filter((_, j) => j !== i))} className="text-slate-300 hover:text-red-600" aria-label="Remove line">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <datalist id="ov-skus-inv">
          {inv.skus.map((s) => (
            <option key={s.sku} value={s.sku}>
              {s.name ?? ""}
            </option>
          ))}
        </datalist>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setManual((ms) => [...ms, blankManual()])}>
            <Plus /> Add line
          </Button>
          <span className="ml-auto text-sm font-semibold text-slate-900">
            {lines.length} line{lines.length === 1 ? "" : "s"} · Total {RM(total)}
          </span>
          <Button size="sm" onClick={create}>
            <FileText /> Generate invoice
          </Button>
        </div>
      </div>
    </div>
  );
}

function InvoiceDoc({ inv, save, invoice: iv, onBack }: { inv: Inventory; save: (i: Inventory) => void; invoice: SupplierInvoice; onBack: () => void }) {
  const company = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.name) ?? "Water Guardian Solution";
  const total = invoiceTotal(iv);
  const pcs = iv.lines.reduce((a, l) => a + l.pcs, 0);
  const deliveries = inv.receipts.filter((r) => iv.receiptIds.includes(r.id)).sort((a, b) => a.date.localeCompare(b.date));
  const patch = (p: Partial<SupplierInvoice>) => save({ ...inv, invoices: (inv.invoices ?? []).map((x) => (x.id === iv.id ? { ...x, ...p } : x)) });

  const csv = () => {
    const rows = [["Invoice", iv.no], ["Supplier", iv.supplier], ["Date", iv.date], [], ["SKU", "Description", "Pcs", "Price per pc (RM)", "Amount (RM)"], ...iv.lines.map((l) => [l.sku, l.desc ?? "", l.pcs, l.price.toFixed(2), lineAmount(l).toFixed(2)]), ["", "", "", "Total", total.toFixed(2)]];
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const url = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${iv.no}-${iv.supplier.replace(/\W+/g, "-")}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button onClick={onBack} className="flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-3.5 w-3.5" /> Invoices
        </button>
        <Button size="sm" variant="outline" className="ml-auto" onClick={csv}>
          <Download /> CSV
        </Button>
        <Button size="sm" variant="outline" onClick={() => window.print()}>
          <Printer /> Print / PDF
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="text-red-600 hover:bg-red-50"
          title="Delete this invoice (the deliveries stay recorded and can go on a new invoice)"
          onClick={() => {
            if (!confirm(`Delete invoice ${iv.no}? The deliveries stay recorded and can be put on a new invoice.`)) return;
            save({ ...inv, invoices: (inv.invoices ?? []).filter((x) => x.id !== iv.id) });
            onBack();
          }}
        >
          <Trash2 /> Delete
        </Button>
        <Button size="sm" variant={iv.paid ? "ghost" : "default"} onClick={() => patch({ paid: iv.paid ? undefined : klToday() })}>
          <CheckCircle2 /> {iv.paid ? `Paid ${iv.paid} — undo` : "Mark as paid"}
        </Button>
      </div>
      <div id="ov-invoice" className="rounded-2xl bg-white p-6 text-[#0f172a] shadow-sm ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748b]">Supplier invoice · {iv.no}</div>
            <div className="text-xl font-extrabold">{iv.supplier}</div>
            <div className="text-xs text-[#64748b]">
              Stock received by {company} · {new Date(`${iv.date}T12:00:00+08:00`).toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" })}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-[#64748b]">Amount to pay</div>
            <div className="text-2xl font-extrabold">{RM(total)}</div>
            {iv.paid ? <div className="mt-1 inline-block rounded-full bg-[#dcfce7] px-2 py-0.5 text-[11px] font-bold text-[#166534]">PAID {iv.paid}</div> : <div className="mt-1 text-[11px] text-[#b45309]">Unpaid</div>}
          </div>
        </div>
        <table className="mt-5 w-full text-xs">
          <thead className="border-b-2 border-[#0f172a] text-[10px] uppercase tracking-wide text-[#64748b]">
            <tr>
              <th className="py-1.5 text-left font-semibold">SKU</th>
              <th className="py-1.5 text-left font-semibold">Description</th>
              <th className="py-1.5 text-right font-semibold">Pcs</th>
              <th className="py-1.5 text-right font-semibold">RM / pc</th>
              <th className="py-1.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e2e8f0]">
            {iv.lines.map((l, i) => (
              <tr key={i}>
                <td className="py-1.5 font-semibold">{l.sku}</td>
                <td className="py-1.5 text-[#475569]">{l.desc ?? ""}</td>
                <td className="py-1.5 text-right tabular-nums">{l.pcs.toLocaleString("en-MY")}</td>
                <td className="py-1.5 text-right tabular-nums">{l.price.toFixed(2)}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">{lineAmount(l).toLocaleString("en-MY", { minimumFractionDigits: 2 })}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#0f172a]">
              <td colSpan={2} className="py-2 font-semibold">
                Total
              </td>
              <td className="py-2 text-right font-semibold tabular-nums">{pcs.toLocaleString("en-MY")}</td>
              <td />
              <td className="py-2 text-right text-sm font-extrabold tabular-nums">{RM(total)}</td>
            </tr>
          </tfoot>
        </table>
        {deliveries.length > 0 && (
          <div className="mt-5">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">Deliveries on this invoice</div>
            <table className="w-full text-[11px] text-[#475569]">
              <tbody>
                {deliveries.map((r) => (
                  <tr key={r.id}>
                    <td className="w-24 py-0.5">{new Date(`${r.date}T12:00:00+08:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td className="py-0.5">{r.ref ?? "—"}</td>
                    <td className="py-0.5">{r.lines.map((l) => `${l.sku} ×${l.pcs}`).join(", ")}</td>
                    <td className="py-0.5 text-right tabular-nums">{RM(receiptTotal(r))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-6 text-[10px] text-[#94a3b8]">Prepared by Priya (Inventory) · OfficeVerse · {new Date().toLocaleDateString("en-MY", { day: "numeric", month: "long", year: "numeric" })}</div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ SKUs & prices
function SkuTable({ inv, save }: { inv: Inventory; save: (i: Inventory) => void }) {
  const [newSku, setNewSku] = useState("");
  const patch = (sku: string, p: Partial<InvSku>) => save({ ...inv, skus: inv.skus.map((s) => (s.sku === sku ? { ...s, ...p } : s)) });
  const num = (v: string) => (v === "" ? undefined : Math.max(0, Number(v)));
  const thisMonth = klToday().slice(0, 7);
  const inMonth = new Map<string, number>();
  for (const r of inv.receipts) if (r.date.startsWith(thisMonth)) for (const l of r.lines) inMonth.set(l.sku, (inMonth.get(l.sku) ?? 0) + l.pcs);
  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-600">Set the supplier price per piece and how many pieces come in a box. Prices fill in automatically when you record stock in (and update to the latest price you enter there). Items you type in on Stock in are added here.</p>
      <table className="w-full text-xs">
        <thead className="text-[10px] uppercase tracking-wide text-slate-500">
          <tr>
            <th className="pb-1 text-left font-medium">SKU</th>
            <th className="pb-1 text-left font-medium">Description</th>
            <th className="pb-1 text-left font-medium">Pcs per box</th>
            <th className="pb-1 text-left font-medium">RM per pc</th>
            <th className="pb-1 text-left font-medium">Usual supplier</th>
            <th className="pb-1 text-right font-medium">In this month</th>
            <th />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {inv.skus.map((s) => (
            <tr key={s.sku}>
              <td className="py-1.5 pr-2 font-semibold text-slate-900">{s.sku}</td>
              <td className="py-1.5 pr-2">
                <input defaultValue={s.name ?? ""} onBlur={(e) => e.target.value !== (s.name ?? "") && patch(s.sku, { name: e.target.value || undefined })} placeholder="optional" className={cn(inp, "w-44")} />
              </td>
              <td className="py-1.5 pr-2">
                <input type="number" min={1} defaultValue={s.pcsPerBox ?? ""} onBlur={(e) => patch(s.sku, { pcsPerBox: num(e.target.value) })} placeholder="—" className={cn(inp, "w-20")} />
              </td>
              <td className="py-1.5 pr-2">
                <input type="number" min={0} step="0.01" defaultValue={s.price ?? ""} onBlur={(e) => patch(s.sku, { price: num(e.target.value) })} placeholder="0.00" className={cn(inp, "w-24")} />
              </td>
              <td className="py-1.5 pr-2">
                <input list="ov-suppliers-2" defaultValue={s.supplier ?? ""} onBlur={(e) => e.target.value !== (s.supplier ?? "") && patch(s.sku, { supplier: e.target.value || undefined })} className={cn(inp, "w-36")} />
              </td>
              <td className="py-1.5 text-right tabular-nums text-slate-600">{inMonth.get(s.sku) ?? "—"}</td>
              <td className="py-1.5 pl-1 text-right">
                <button
                  onClick={() => {
                    if (inv.receipts.some((r) => r.lines.some((l) => l.sku === s.sku))) return alert("This SKU has stock-in records, so it can't be removed.");
                    save({ ...inv, skus: inv.skus.filter((x) => x.sku !== s.sku) });
                  }}
                  className="text-slate-300 hover:text-red-600"
                  aria-label={`Remove ${s.sku}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <datalist id="ov-suppliers-2">
        {inv.suppliers.map((x) => (
          <option key={x} value={x} />
        ))}
      </datalist>
      <div className="flex items-center gap-2">
        <input value={newSku} onChange={(e) => setNewSku(e.target.value.toUpperCase())} placeholder="New SKU" className={cn(inp, "w-40")} />
        <Button
          size="sm"
          variant="outline"
          disabled={!newSku.trim() || inv.skus.some((s) => s.sku === newSku.trim())}
          onClick={() => {
            save({ ...inv, skus: [...inv.skus, { sku: newSku.trim() }] });
            setNewSku("");
          }}
        >
          <Plus /> Add SKU
        </Button>
      </div>
    </div>
  );
}
