"use client";

// New product launch: the owner drops a product photo, the team prepares the listing, posters,
// a short promo video and a price suggestion, ready to post on Shopee / Lazada.

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Film, ImagePlus, Loader2, PenLine, Rocket, Tag, Trash2, X } from "lucide-react";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { pricePlan, type LaunchPack, type LaunchPlatform } from "@/lib/data/launch";
import { drawPoster, loadImage, POSTER_SIZES, POSTER_STYLES, recordVideo, videoFormat, type MediaInput } from "@/lib/launch/media";
import { cn } from "@/lib/utils";

type Usage = { input: number; output: number };
type Tab = "listing" | "posters" | "video" | "price";
const LAST_KEY = "ov:launch-last";
const PLAT_LABEL: Record<LaunchPlatform, string> = { shopee: "Shopee", lazada: "Lazada" };

/** Open the launch screen (from the quick menu, an employee or the getting-started card). */
export const openLaunch = () => useUI.getState().set({ dialog: "launch" });

/** Resize an image file in the browser: max side `max`, JPEG unless the photo has transparency (PNG kept). */
async function resize(file: File, max: number, keepPng: boolean): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Use a PNG, JPEG or WebP image.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That image is over 15 MB.");
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return keepPng && file.type === "image/png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
}

/** The first active employee from a list of preferences, else the assistant. */
function useTeam() {
  const employees = useOffice((s) => s.employees);
  return useMemo(() => {
    const pick = (ids: string[], role: string) => {
      const e = ids.map((id) => employees.find((x) => x.id === id && x.active)).find(Boolean) ?? employees.find((x) => x.id === "emp-ea" && x.active);
      return { id: e?.id ?? null, name: e?.name ?? "Your team", first: (e?.name ?? "Your team").split(" ")[0], title: e?.title ?? role, model: e?.ai?.model };
    };
    return {
      lead: pick(["emp-mkt-spec", "emp-ops", "emp-cd"], "Marketplace Specialist"),
      design: pick(["emp-gd", "emp-cd", "emp-social", "emp-mkt-spec"], "Graphic Designer"),
      video: pick(["emp-video", "emp-social", "emp-cd", "emp-mkt-spec"], "Video Producer"),
      price: pick(["emp-fin", "emp-ba", "emp-strat", "emp-ops"], "Finance Analyst"),
    };
  }, [employees]);
}

function CopyBtn({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        })
      }
      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
    >
      {done ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
      {done ? "Copied" : label}
    </button>
  );
}

const download = (href: string, name: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
};
/** "Hafiz", "Hafiz and Aisyah", "Hafiz, Farah and Aisyah" — each person once */
function listNames(names: string[]) {
  const u = [...new Set(names)];
  return u.length > 1 ? `${u.slice(0, -1).join(", ")} and ${u[u.length - 1]}` : (u[0] ?? "the team");
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "product";

interface Saved {
  pack: LaunchPack;
  photo: string;
  cost: number | null;
  platforms: LaunchPlatform[];
  at: string;
}

export function LaunchStudio() {
  const open = useUI((s) => s.dialog === "launch");
  const set = useUI((s) => s.set);
  const toast = useUI((s) => s.toast);
  const team = useTeam();
  const profilePlatforms = useOffice((s) => s.settings.profile?.shop.platforms);
  const shopName = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.name ?? "Your shop");
  const color = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.color ?? "#0ea5e9");
  const logoUrl = useOffice((s) => s.settings.logoUrl);

  // inputs
  const [photos, setPhotos] = useState<{ full: string; ai: string }[]>([]);
  const [shots, setShots] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  const [notes, setNotes] = useState("");
  const [comp, setComp] = useState("");
  const [platforms, setPlatforms] = useState<LaunchPlatform[]>(["shopee", "lazada"]);
  const [langs, setLangs] = useState<("en" | "ms")[]>(["en", "ms"]);
  // run + result
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<Saved | null>(null);
  const [tab, setTab] = useState<Tab>("listing");
  const [feeRates, setFeeRates] = useState<Partial<Record<LaunchPlatform, number | null>>>({});

  useEffect(() => {
    if (!open) return;
    if (profilePlatforms?.length) setPlatforms(profilePlatforms);
    try {
      const raw = localStorage.getItem(LAST_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restores the last launch once on open
      if (raw && !result) setResult(JSON.parse(raw) as Saved);
    } catch {}
    // real fee rates, when the shop has settled orders
    fetch("/api/prices", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j?.fee && setFeeRates({ shopee: j.fee.shopee?.rate ?? null, lazada: j.fee.lazada?.rate ?? null }))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const addPhotos = async (files: FileList | null, kind: "photo" | "shot") => {
    if (!files) return;
    try {
      for (const f of Array.from(files)) {
        if (kind === "photo") {
          const [full, ai] = await Promise.all([resize(f, 1400, true), resize(f, 1024, false)]);
          setPhotos((xs) => [...xs, { full, ai }].slice(0, 3));
        } else {
          const s = await resize(f, 1200, false);
          setShots((xs) => [...xs, s].slice(0, 3));
        }
      }
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Couldn't use that image");
    }
  };

  const start = async () => {
    if (!photos.length) return setErr("Add a photo of the product first.");
    if (!platforms.length) return setErr("Choose Shopee, Lazada or both.");
    setErr(null);
    setBusy(true);
    // the team visibly gets to work in the office
    const st = useOffice.getState();
    const jobs = [
      [team.lead, "Write the listing for the new product"],
      [team.design, "Design posters for the new product"],
      [team.video, "Make a promo video for the new product"],
      [team.price, "Check competitor prices and suggest a selling price"],
    ] as const;
    const taskIds: [string, string][] = [];
    for (const [who, title] of jobs) {
      if (!who.id || taskIds.some(([e]) => e === who.id)) continue;
      const t = st.assignTask({ employeeId: who.id, title, instructions: title, priority: "high", source: "ceo" });
      if (t.ok && t.id) {
        st.updateTask(t.id, { status: "running" });
        taskIds.push([who.id, t.id]);
      }
    }
    const costN = Number(cost) > 0 ? Number(cost) : null;
    try {
      const r = await fetch("/api/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee: { name: team.lead.name, title: team.lead.title, model: team.lead.model },
          photos: photos.map((p) => p.ai),
          shots,
          name,
          notes,
          cost: costN,
          competitors: comp,
          platforms,
          languages: langs,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { pack?: LaunchPack; usage?: Usage; model?: string; error?: string };
      if (!r.ok || !j.pack) throw new Error(j.error ?? `Request failed (${r.status})`);
      const saved: Saved = { pack: j.pack, photo: photos[0].full, cost: costN, platforms, at: new Date().toISOString() };
      setResult(saved);
      setTab("listing");
      try {
        localStorage.setItem(LAST_KEY, JSON.stringify(saved));
      } catch {}
      taskIds.forEach(([, id], i) => useOffice.getState().updateTask(id, { status: "completed", result: `Launch pack for ${j.pack!.product} is ready.`, ...(i === 0 ? { usage: j.usage, model: j.model } : {}) }));
      {
        const o = useOffice.getState();
        o.updateSettings({ gettingStarted: { ...o.settings.gettingStarted, launched: true } });
      }
      toast("success", `${team.lead.first} and the team finished the launch pack for ${j.pack.product}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErr(msg);
      taskIds.forEach(([, id]) => useOffice.getState().updateTask(id, { status: "failed", result: msg }));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setResult(null);
    setPhotos([]);
    setShots([]);
    setName("");
    setCost("");
    setNotes("");
    setComp("");
    try {
      localStorage.removeItem(LAST_KEY);
    } catch {}
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && set({ dialog: null })}>
      <DialogContent title="New product launch" description="Drop a product photo. The team writes the listing, designs posters, makes a short video and suggests a price." className="max-w-3xl">
        <div className="max-h-[78dvh] overflow-y-auto p-5">
          {!result ? (
            <div className="space-y-4">
              {/* photos */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-700">Product photo</div>
                <div className="flex flex-wrap gap-2">
                  {photos.map((p, i) => (
                    <div key={i} className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.full} alt={`Photo ${i + 1}`} className="h-full w-full object-contain" />
                      <button type="button" aria-label="Remove photo" onClick={() => setPhotos((xs) => xs.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full bg-white/90 p-0.5 text-slate-600 shadow">
                        <X className="h-3.5 w-3.5" />
                      </button>
                      {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-sky-600 px-1 text-[9px] font-bold text-white">MAIN</span>}
                    </div>
                  ))}
                  {photos.length < 3 && (
                    <label
                      className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-slate-300 text-[11px] text-slate-500 hover:border-sky-400 hover:text-sky-700"
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        void addPhotos(e.dataTransfer.files, "photo");
                      }}
                    >
                      <ImagePlus className="h-5 w-5" />
                      {photos.length ? "Add more" : "Add photo"}
                      <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" aria-label="Product photo" onChange={(e) => (void addPhotos(e.target.files, "photo"), (e.target.value = ""))} />
                    </label>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">A clear photo on a plain background works best. A PNG with a transparent background looks great on posters.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Product name (optional)</span>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="The team can name it from the photo" maxLength={120} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-slate-700">Your cost per unit (RM)</span>
                  <Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} placeholder="e.g. 12.50 — for the price check" />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">What should the team know?</span>
                <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Size, material, colours, what's in the box, who it's for, warranty…" maxLength={2000} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-700">Sell on</div>
                  <div className="flex gap-2">
                    {(["shopee", "lazada"] as LaunchPlatform[]).map((p) => (
                      <Pill key={p} on={platforms.includes(p)} onClick={() => setPlatforms((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]))}>
                        {PLAT_LABEL[p]}
                      </Pill>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-700">Listing language</div>
                  <div className="flex gap-2">
                    {(
                      [
                        ["en", "English"],
                        ["ms", "Bahasa Melayu"],
                      ] as const
                    ).map(([l, label]) => (
                      <Pill key={l} on={langs.includes(l)} onClick={() => setLangs((xs) => (xs.includes(l) ? (xs.length > 1 ? xs.filter((x) => x !== l) : xs) : [...xs, l]))}>
                        {label}
                      </Pill>
                    ))}
                  </div>
                </div>
              </div>
              {/* competitors */}
              <div className="rounded-xl border border-slate-200 p-3">
                <div className="text-xs font-semibold text-slate-700">Competitors (optional, for a better price)</div>
                <p className="mb-2 text-[11px] text-slate-500">Paste links or prices of similar products, or add screenshots of their listings. Without these, the price is an estimate.</p>
                <Textarea rows={2} value={comp} onChange={(e) => setComp(e.target.value)} placeholder={"https://shopee.com.my/…  RM 39.90, 2k sold\nAnother shop: RM 45"} maxLength={3000} />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {shots.map((s, i) => (
                    <div key={i} className="relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s} alt={`Screenshot ${i + 1}`} className="h-full w-full object-cover" />
                      <button type="button" aria-label="Remove screenshot" onClick={() => setShots((xs) => xs.filter((_, j) => j !== i))} className="absolute right-0.5 top-0.5 rounded-full bg-white/90 p-0.5 text-slate-600">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {shots.length < 3 && (
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
                      <ImagePlus className="h-3.5 w-3.5" /> Add screenshot
                      <input type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" aria-label="Competitor screenshot" onChange={(e) => (void addPhotos(e.target.files, "shot"), (e.target.value = ""))} />
                    </label>
                  )}
                </div>
              </div>
              {/* who does what */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  [team.lead, "Listing", <PenLine key="l" className="h-3.5 w-3.5" />],
                  [team.design, "Posters", <ImagePlus key="p" className="h-3.5 w-3.5" />],
                  [team.video, "Video", <Film key="v" className="h-3.5 w-3.5" />],
                  [team.price, "Price", <Tag key="t" className="h-3.5 w-3.5" />],
                ].map(([who, job, icon], i) => {
                  const w = who as ReturnType<typeof useTeam>["lead"];
                  return (
                    <div key={i} className={cn("rounded-lg border px-2.5 py-2 text-[11px]", busy ? "border-sky-300 bg-sky-50" : "border-slate-200")}>
                      <div className="flex items-center gap-1 font-semibold text-slate-700">
                        {icon as React.ReactNode} {job as string}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-slate-500">
                        {busy && <Loader2 className="h-3 w-3 animate-spin" />} {w.first}
                        {busy ? " is on it…" : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
              {err && <p className="text-xs text-red-600">{err}</p>}
              <Button className="w-full" onClick={start} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} {busy ? "The team is working… (about a minute)" : "Hand it to the team"}
              </Button>
            </div>
          ) : (
            <Results saved={result} feeRates={feeRates} tab={tab} setTab={setTab} onNew={reset} shopName={shopName} color={color} logoUrl={logoUrl ?? null} team={team} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn("rounded-full border px-3 py-1 text-xs font-medium transition", on ? "border-sky-500 bg-sky-50 text-sky-800" : "border-slate-200 text-slate-600 hover:bg-slate-50")}
    >
      {on && <Check className="mr-1 inline h-3 w-3" />}
      {children}
    </button>
  );
}

function Results({
  saved,
  feeRates,
  tab,
  setTab,
  onNew,
  shopName,
  color,
  logoUrl,
  team,
}: {
  saved: Saved;
  feeRates: Partial<Record<LaunchPlatform, number | null>>;
  tab: Tab;
  setTab: (t: Tab) => void;
  onNew: () => void;
  shopName: string;
  color: string;
  logoUrl: string | null;
  team: ReturnType<typeof useTeam>;
}) {
  const { pack } = saved;
  const plans = useMemo(() => pricePlan({ cost: saved.cost, suggested: pack.price.suggested, platforms: saved.platforms, feeRates }), [saved, pack, feeRates]);
  // what the posters and video show (editable)
  const [tagline, setTagline] = useState(pack.tagline);
  const [badge, setBadge] = useState(pack.badge);
  const [price, setPrice] = useState(plans[0]?.price != null ? String(plans[0].price) : "");
  const [imgs, setImgs] = useState<{ photo: HTMLImageElement; logo: HTMLImageElement | null } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([loadImage(saved.photo), logoUrl ? loadImage(logoUrl).catch(() => null) : Promise.resolve(null)]).then(([photo, logo]) => live && setImgs({ photo, logo }));
    return () => {
      live = false;
    };
  }, [saved.photo, logoUrl]);
  const media: MediaInput | null = imgs ? { ...imgs, product: pack.product, tagline, points: pack.points, badge, price: Number(price) > 0 ? Number(price) : null, shop: shopName, color } : null;

  const tabs: [Tab, string][] = [
    ["listing", "Listing"],
    ["posters", "Posters"],
    ["video", "Video"],
    ["price", "Price"],
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={saved.photo} alt="" className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain" />
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-slate-900">{pack.product}</div>
          <div className="text-xs text-slate-500">
            {pack.category ? `${pack.category} · ` : ""}
            {saved.platforms.map((p) => PLAT_LABEL[p]).join(" & ")} · prepared by {listNames([team.lead.first, team.design.first, team.video.first, team.price.first])}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onNew}>
          <Trash2 className="h-3.5 w-3.5" /> New product
        </Button>
      </div>
      {pack.ask.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="font-semibold">The team would like to know</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {pack.ask.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}
      <div role="tablist" className="flex gap-1 rounded-xl bg-slate-100 p-1">
        {tabs.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold", tab === t ? "bg-white text-slate-900 shadow" : "text-slate-600")}>
            {label}
          </button>
        ))}
      </div>

      {tab === "listing" && (
        <div className="space-y-3">
          {pack.listings.map((l, i) => (
            <div key={i} className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {PLAT_LABEL[l.platform]} · {l.lang === "ms" ? "Bahasa Melayu" : "English"}
              </div>
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900">{l.title}</div>
                <CopyBtn text={l.title} label="Title" />
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">{l.title.length} characters</div>
              <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 font-sans text-xs text-slate-700">{l.description}</pre>
              <div className="mt-2 flex justify-end">
                <CopyBtn text={l.description} label="Description" />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1">
                {l.keywords.map((k) => (
                  <span key={k} className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] text-sky-800">
                    {k}
                  </span>
                ))}
                <CopyBtn text={l.keywords.join(", ")} label="Keywords" />
              </div>
            </div>
          ))}
          {pack.hashtags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
              <span className="mr-1 font-semibold text-slate-700">Hashtags for social posts</span>
              {pack.hashtags.join(" ")}
              <CopyBtn text={pack.hashtags.join(" ")} />
            </div>
          )}
        </div>
      )}

      {(tab === "posters" || tab === "video") && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-slate-700">Tagline</span>
            <Input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={60} />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-slate-700">Sticker</span>
            <Input value={badge} onChange={(e) => setBadge(e.target.value.toUpperCase())} maxLength={14} placeholder="e.g. NEW" />
          </label>
          <label className="block text-xs">
            <span className="mb-1 block font-semibold text-slate-700">Price on poster (RM)</span>
            <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Leave empty to hide" />
          </label>
        </div>
      )}

      {tab === "posters" && (media ? <Posters m={media} name={pack.product} /> : <Loading />)}
      {tab === "video" && (media ? <Video m={media} name={pack.product} /> : <Loading />)}

      {tab === "price" && (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {plans.map((p) => (
              <div key={p.platform} className="rounded-xl border border-slate-200 p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{PLAT_LABEL[p.platform]}</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{p.price != null ? `RM ${p.price.toFixed(2)}` : "—"}</div>
                <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                  <div>
                    Platform fees ≈ {Math.round(p.feeRate * 100)}%{feeRates[p.platform] != null ? " (from your orders)" : " (typical)"}
                  </div>
                  {p.profit != null && (
                    <div>
                      You keep ≈ RM {p.profit.toFixed(2)} a unit ({Math.round((p.margin ?? 0) * 100)}% margin)
                    </div>
                  )}
                  {p.floor != null && <div>Lowest price for a 25% margin: RM {p.floor.toFixed(2)}</div>}
                  {p.belowFloor && <div className="font-medium text-amber-700">The market price is below your margin floor, so we raised it. Consider a bundle or a lower cost.</div>}
                  {saved.cost == null && <div className="text-amber-700">Add your cost per unit for a profit check.</div>}
                </div>
              </div>
            ))}
          </div>
          {(pack.price.low != null || pack.price.why) && (
            <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-700">
              <div className="font-semibold text-slate-800">
                {team.price.first}&apos;s view{pack.price.low != null && pack.price.high != null ? ` · market range RM ${pack.price.low}–${pack.price.high}` : ""}
              </div>
              <p className="mt-1">{pack.price.why}</p>
            </div>
          )}
          {pack.price.competitors.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-1.5 text-xs font-semibold text-slate-800">Competitors</div>
              <ul className="divide-y divide-slate-100 text-xs">
                {pack.price.competitors.map((c, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="min-w-0">
                      <span className="font-medium text-slate-800">{c.name}</span>
                      {c.note && <span className="text-slate-500"> · {c.note}</span>}
                    </span>
                    <span className="shrink-0 font-semibold text-slate-900">{c.price != null ? `RM ${c.price.toFixed(2)}` : "—"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
      <Loader2 className="h-4 w-4 animate-spin" /> Preparing…
    </div>
  );
}

function Posters({ m, name }: { m: MediaInput; name: string }) {
  const [size, setSize] = useState<(typeof POSTER_SIZES)[number]["id"]>("square");
  const S = POSTER_SIZES.find((s) => s.id === size)!;
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {POSTER_SIZES.map((s) => (
          <Pill key={s.id} on={size === s.id} onClick={() => setSize(s.id)}>
            {s.label}
          </Pill>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {POSTER_STYLES.map((st) => (
          <PosterCard key={st.id + size} style={st.id} label={st.label} m={m} w={S.w} h={S.h} file={`${slug(name)}-${st.id}-${S.id}.png`} />
        ))}
      </div>
    </div>
  );
}

function PosterCard({ style, label, m, w, h, file }: { style: (typeof POSTER_STYLES)[number]["id"]; label: string; m: MediaInput; w: number; h: number; file: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawPoster(ref.current, style, m, w, h);
  }, [style, m, w, h]);
  return (
    <div className="space-y-1.5">
      <canvas ref={ref} className="w-full rounded-lg border border-slate-200 shadow-sm" aria-label={`${label} poster`} />
      <Button variant="outline" size="sm" className="w-full" onClick={() => ref.current && download(ref.current.toDataURL("image/png"), file)}>
        <Download className="h-3.5 w-3.5" /> {label} poster
      </Button>
    </div>
  );
}

function Video({ m, name }: { m: MediaInput; name: string }) {
  const [busy, setBusy] = useState(false);
  const [p, setP] = useState(0);
  const [out, setOut] = useState<{ url: string; ext: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => () => void (out && URL.revokeObjectURL(out.url)), [out]);
  const fmt = typeof window !== "undefined" ? videoFormat() : null;
  const make = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { blob, ext } = await recordVideo(m, setP);
      setOut({ url: URL.createObjectURL(blob), ext });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
      <div className="aspect-[9/16] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
        {out ? <video src={out.url} controls playsInline className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center px-4 text-center text-xs text-slate-400">{busy ? `Recording… ${Math.round(p * 100)}%` : "A 12-second vertical video for TikTok, Reels and Shopee Video."}</div>}
      </div>
      <div className="space-y-2 text-xs text-slate-600">
        <p>The video shows your photo with the tagline, three selling points, then the price and your shop name. Edit the words above, then make it.</p>
        {!fmt && <p className="text-amber-700">This browser can&apos;t record video. Try Chrome or Safari.</p>}
        <Button onClick={make} disabled={busy || !fmt}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />} {busy ? "Making the video…" : out ? "Make it again" : "Make the video"}
        </Button>
        {out && (
          <Button variant="outline" onClick={() => download(out.url, `${slug(name)}-promo.${out.ext}`)}>
            <Download className="h-4 w-4" /> Download ({out.ext.toUpperCase()})
          </Button>
        )}
        {out?.ext === "webm" && <p className="text-[11px] text-slate-500">This browser saves WebM. TikTok and Instagram accept it; for Shopee Video, open the file in CapCut and export as MP4, or make it in Safari.</p>}
        {err && <p className="text-red-600">{err}</p>}
      </div>
    </div>
  );
}
