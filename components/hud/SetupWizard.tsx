"use client";

// First-run setup: a new owner names their shop, picks any side businesses and their team.
// Shown once, only for a brand-new office (offices made before this wizard count as set up).

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, ShoppingBag, Sparkles, Users, Briefcase, Rocket, ImagePlus } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { Avatar } from "./Avatar";
import { Switch } from "@/components/ui/switch";
import { defaultAnswers, fullStaff, personaliseCeoSuite, planSetup, simpleStaff, platformWords, setupErrors, slotOfDept, type Platform, type SetupAnswers } from "@/lib/data/setup";
import { cn } from "@/lib/utils";
import { toFrameImage } from "./SettingsDialog";

const STEPS = [
  { id: "you", label: "You", icon: Sparkles },
  { id: "shop", label: "Shop", icon: ShoppingBag },
  { id: "more", label: "Other work", icon: Briefcase },
  { id: "team", label: "Team", icon: Users },
  { id: "go", label: "Ready", icon: Rocket },
] as const;

export function SetupWizard() {
  const done = useOffice((s) => s.settings.setupDone);
  if (done !== false) return null;
  return createPortal(<Wizard />, document.body);
}

function Wizard() {
  const employees = useOffice((s) => s.employees);
  const departments = useOffice((s) => s.departments);
  const [a, setA] = useState<SetupAnswers>(() => defaultAnswers(useOffice.getState().employees));
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const patch = (p: Partial<SetupAnswers>) => setA((x) => ({ ...x, ...p }));

  // errors that belong to the current step
  const errs = useMemo(() => {
    const all = setupErrors(a);
    const mine: Record<string, RegExp> = { shop: /shop or brand|sales target/, more: /projects|services/, team: /staff/ };
    const re = mine[STEPS[step].id];
    return re ? all.filter((e) => re.test(e)) : [];
  }, [a, step]);

  const next = () => {
    if (errs.length) return setTried(true);
    setTried(false);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

  const [logo, setLogo] = useState<string | null>(null);
  const finish = (openIntegrations: boolean) => {
    if (setupErrors(a).length) return setTried(true);
    const st = useOffice.getState();
    const plan = planSetup({ companies: st.companies, departments: st.departments, employees: st.employees }, a);
    st.hydrate({ companies: plan.companies, departments: plan.departments, employees: plan.employees, furniture: personaliseCeoSuite(st.furniture, a.shopName) });
    st.updateSettings(logo ? { ...plan.settings, logoUrl: logo } : plan.settings);
    // a clean CEO office: desk, rug and lamp only; the owner adds the rest in Settings → CEO
    st.furnishCeoOffice([]);
    st.recordAudit("setup", "workspace", null, `Office set up for ${plan.settings.profile?.shop.name}`);
    const ui = useUI.getState();
    ui.toast("success", `Welcome to your office, ${plan.settings.ceoName}! Furnish your room in Settings → CEO.`);
    if (openIntegrations) ui.set({ dialog: "settings", settingsTab: "integrations" });
  };

  // the team step: groups by room, slots switched off are hidden
  const groups = useMemo(() => {
    const on = { shop: true, projects: a.projects.on, services: a.services.on };
    const nameFor = (id: string, fallback: string) => {
      const k = slotOfDept(id);
      if (k === "shop") return `${a.shopName.trim() || "Your shop"} E-Commerce`;
      if (k === "projects") return a.projects.name.trim() || "Projects";
      if (k === "services") return a.services.name.trim() || "Services";
      return fallback;
    };
    return departments
      .filter((d) => {
        const k = slotOfDept(d.id);
        return k ? on[k] : d.active;
      })
      .map((d) => ({ id: d.id, name: nameFor(d.id, d.name), people: employees.filter((e) => e.departmentId === d.id && e.id !== "ceo") }))
      .filter((g) => g.people.length);
  }, [departments, employees, a.shopName, a.projects, a.services]);

  const keep = new Set(a.staff);
  const toggle = (id: string, v: boolean) => patch({ staff: v ? [...new Set([...a.staff, id])] : a.staff.filter((x) => x !== id) });
  const visibleKept = groups.flatMap((g) => g.people).filter((p) => keep.has(p.id)).length;
  // office size presets: Simple (assistant + business teams) or Full team; ticking switches makes it "custom"
  const simple = useMemo(() => simpleStaff(employees, a), [employees, a]);
  const full = useMemo(() => fullStaff(employees), [employees]);
  const visibleIds = new Set(groups.flatMap((g) => g.people).map((p) => p.id));
  const same = (ids: string[]) => {
    const want = new Set(ids.filter((x) => visibleIds.has(x)));
    return [...visibleIds].every((x) => want.has(x) === keep.has(x));
  };
  const size = same(simple) ? "simple" : same(full) ? "full" : "custom";

  const S = STEPS[step];
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Set up your office">
      <div className="ov-rise flex max-h-[100dvh] w-full max-w-xl flex-col overflow-hidden bg-panel shadow-2xl sm:max-h-[88dvh] sm:rounded-3xl">
        {/* header */}
        <div className="bg-gradient-to-br from-sky-600 to-indigo-700 px-6 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))] text-white sm:pt-6">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-100">Set up your office · {step + 1} of {STEPS.length}</div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight">{TITLE[S.id]}</h2>
          <p className="mt-1 text-sm text-sky-100">{SUB[S.id]}</p>
          <ol className="mt-4 flex gap-1.5" aria-label="Progress">
            {STEPS.map((x, i) => (
              <li key={x.id} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-white" : "bg-white/25")} aria-current={i === step ? "step" : undefined}>
                <span className="sr-only">{x.label}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {S.id === "you" && (
            <>
              <Field label="Your name" hint="Your staff call you this. Leave empty for “CEO”.">
                <input className={INPUT} value={a.ownerName} onChange={(e) => patch({ ownerName: e.target.value })} placeholder="e.g. Sarah" autoFocus maxLength={40} />
              </Field>
              <Field label="Language" hint="Menus, and the language your staff reply in.">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["en", "English"],
                      ["ms", "Bahasa Melayu"],
                      ["zh", "中文"],
                    ] as const
                  ).map(([v, l]) => (
                    <Choice key={v} on={a.language === v} onClick={() => patch({ language: v })}>
                      {l}
                    </Choice>
                  ))}
                </div>
              </Field>
            </>
          )}

          {S.id === "shop" && (
            <>
              <Field label="Shop or brand name" error={tried && !a.shopName.trim() ? "Enter your shop or brand name." : undefined}>
                <input className={INPUT} value={a.shopName} onChange={(e) => patch({ shopName: e.target.value })} placeholder="e.g. Sarah's Kitchen" autoFocus maxLength={60} />
              </Field>
              <Field label="Logo" hint="Optional. Goes on your delivery van and in the office. You can change it later in Settings.">
                <div className="flex items-center gap-3">
                  <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="Your logo" className="h-full w-full object-contain p-1" />
                    ) : (
                      <ImagePlus className="h-5 w-5 text-slate-400" />
                    )}
                  </span>
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    {logo ? "Change logo" : "Upload logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        try {
                          setLogo(await toFrameImage(f, "image/png"));
                        } catch (err) {
                          useUI.getState().toast("error", err instanceof Error ? err.message : "Couldn't use that image");
                        }
                      }}
                    />
                  </label>
                  {logo && (
                    <button type="button" className="text-xs text-slate-500 hover:text-red-600" onClick={() => setLogo(null)}>
                      Remove
                    </button>
                  )}
                </div>
              </Field>
              <Field label="What do you sell?" hint="A few words. Your staff use this when they write listings and replies.">
                <input className={INPUT} value={a.sells} onChange={(e) => patch({ sells: e.target.value })} placeholder="e.g. kitchen knives and chopping boards" maxLength={120} />
              </Field>
              <Field label="Where do you sell?">
                <div className="grid grid-cols-2 gap-2">
                  {(["shopee", "lazada"] as Platform[]).map((p) => {
                    const on = a.platforms.includes(p);
                    return (
                      <Choice key={p} on={on} onClick={() => patch({ platforms: on ? a.platforms.filter((x) => x !== p) : [...a.platforms, p] })}>
                        {p === "shopee" ? "Shopee" : "Lazada"}
                      </Choice>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[12px] text-slate-500">You connect the shops after setup, in Settings → Integrations.</p>
              </Field>
              <Field label="Monthly sales target (RM)" hint="Optional. The dashboard shows your progress towards it." error={tried && errs.some((e) => /target/.test(e)) ? "Enter a positive number, or leave it empty." : undefined}>
                <input
                  className={INPUT}
                  inputMode="numeric"
                  value={a.salesTarget ?? ""}
                  onChange={(e) => {
                    const v = e.target.value.replace(/[^\d.]/g, "");
                    patch({ salesTarget: v ? Number(v) : null });
                  }}
                  placeholder="e.g. 50000"
                />
              </Field>
            </>
          )}

          {S.id === "more" && (
            <>
              <Side
                title="I also run a projects business"
                sub="Quotations, projects, milestones and installs — e.g. renovation, events, contracting."
                v={a.projects}
                set={(projects) => patch({ projects })}
                namePh="e.g. Sarah Renovation"
                doesPh="e.g. kitchen renovation projects"
                tried={tried}
              />
              <Side
                title="I also run a services business"
                sub="Client jobs with deadlines and invoices — e.g. translation, design, consulting."
                v={a.services}
                set={(services) => patch({ services })}
                namePh="e.g. Sarah Translations"
                doesPh="e.g. English–Malay translation"
                tried={tried}
              />
              <p className="text-[12px] text-slate-500">Each one gets its own room and team in the office. Skip both if you only sell online — you can add them later in the dashboard.</p>
            </>
          )}

          {S.id === "team" && (
            <>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Office size">
                {(
                  [
                    ["simple", "Simple", `Your assistant and your business team${a.projects.on || a.services.on ? "s" : ""}`, simple],
                    ["full", "Full team", "Plus marketing, finance and IT staff", full],
                  ] as const
                ).map(([id, title, sub, ids]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={size === id}
                    onClick={() => patch({ staff: ids })}
                    className={cn(
                      "rounded-2xl p-3 text-left ring-1 transition-colors",
                      size === id ? "bg-sky-50 ring-2 ring-sky-500" : "ring-slate-200 hover:bg-slate-50",
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      {size === id && <Check className="h-4 w-4 text-sky-600" />}
                      {title}
                      <span className="ml-auto text-xs font-medium text-slate-500">{ids.filter((x) => visibleIds.has(x)).length} staff</span>
                    </div>
                    <div className="mt-0.5 text-[12px] leading-snug text-slate-500">{sub}</div>
                  </button>
                ))}
              </div>
              <p className="text-sm text-slate-600">
                {size === "custom" ? "Your own mix. " : ""}Fine-tune below. Everyone is an AI employee with their own job; switched-off staff leave their desks and can be brought back anytime from Team. Rooms with nobody in them become spare rooms.
              </p>
              {tried && errs.length > 0 && <p className="text-sm font-medium text-rose-600">{errs[0]}</p>}
              {groups.map((g) => {
                const all = g.people.every((p) => keep.has(p.id));
                return (
                  <section key={g.id} className="rounded-2xl ring-1 ring-slate-200">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                      <h3 className="truncate text-[13px] font-semibold text-slate-800">{g.name}</h3>
                      <button
                        className="shrink-0 text-[12px] font-medium text-sky-600 hover:underline"
                        onClick={() => patch({ staff: all ? a.staff.filter((x) => !g.people.some((p) => p.id === x)) : [...new Set([...a.staff, ...g.people.map((p) => p.id)])] })}
                      >
                        {all ? "None" : "All"}
                      </button>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {g.people.map((p) => (
                        <li key={p.id}>
                          <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
                            <Avatar id={p.id} appearance={p.appearance} size={36} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-slate-900">{p.name}</span>
                              <span className="block truncate text-[12px] text-slate-500">{p.title}</span>
                            </span>
                            <Switch checked={keep.has(p.id)} onCheckedChange={(v) => toggle(p.id, v)} aria-label={`Keep ${p.name}`} />
                          </label>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </>
          )}

          {S.id === "go" && (
            <>
              <ul className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700 ring-1 ring-slate-200">
                <Sum k="Owner" v={a.ownerName.trim() || "CEO"} />
                <Sum k="Shop" v={`${a.shopName.trim()} · ${platformWords(a.platforms)}`} />
                {a.sells.trim() && <Sum k="Sells" v={a.sells.trim()} />}
                {a.projects.on && <Sum k="Projects" v={a.projects.name.trim()} />}
                {a.services.on && <Sum k="Services" v={a.services.name.trim()} />}
                <Sum k="Team" v={`${visibleKept} staff`} />
                {a.salesTarget ? <Sum k="Target" v={`RM ${a.salesTarget.toLocaleString("en-MY")} a month`} /> : null}
              </ul>
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl p-4 ring-1 ring-slate-200">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">Show sample numbers for now</span>
                  <span className="block text-[12px] text-slate-500">Clearly labelled “sample” until you connect a shop, so the office isn’t empty on day one. Turn off anytime in Settings → Data & system.</span>
                </span>
                <Switch checked={a.sampleData} onCheckedChange={(v) => patch({ sampleData: v })} aria-label="Show sample numbers" />
              </label>
              <p className="text-[12px] text-slate-500">Next: connect your {platformWords(a.platforms)} {a.platforms.length > 1 ? "shops" : "shop"}, link Telegram for the morning briefing, and add the app to your phone’s Home Screen.</p>
            </>
          )}
        </div>

        {/* footer */}
        {S.id === "go" ? (
          <div className="grid gap-2 border-t border-slate-200 px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:flex sm:items-center">
            <button onClick={back} className="order-3 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-100 sm:order-1">
              <ArrowLeft className="h-4 w-4" /> Back
            </button>
            <span className="hidden flex-1 sm:order-2 sm:block" />
            <button onClick={() => finish(false)} className="order-2 h-11 rounded-xl px-4 text-sm font-medium text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 sm:order-3 sm:ring-0">
              Explore first
            </button>
            <button onClick={() => finish(true)} className="order-1 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-700 sm:order-4">
              <Check className="h-4 w-4" /> Connect my shop
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 border-t border-slate-200 px-6 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
            {step > 0 && (
              <button onClick={back} className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-600 hover:bg-slate-100">
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            <span className="flex-1" />
            <button onClick={next} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-700">
              Next <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const TITLE: Record<(typeof STEPS)[number]["id"], string> = {
  you: "Welcome to OfficeVerse",
  shop: "Your online shop",
  more: "Anything else you run?",
  team: "Choose your team",
  go: "Your office is ready",
};
const SUB: Record<(typeof STEPS)[number]["id"], string> = {
  you: "A 3D office where AI staff run your shop with you. Setup takes about two minutes.",
  shop: "Your shop gets its own room, with staff for orders, ads, stock and customers.",
  more: "Optional. Other businesses get their own room and team too.",
  team: "Your AI employees. Keep everyone, or only the roles you need.",
  go: "Here’s what we’ll set up. You can change any of it later.",
};

const INPUT =
  "h-11 w-full rounded-xl border border-slate-300 bg-panel px-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-sm font-semibold text-slate-800">{label}</div>
      {children}
      {error ? <p className="mt-1.5 text-[12px] font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-[12px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-medium ring-1 transition-colors",
        on ? "bg-sky-50 text-sky-700 ring-2 ring-sky-500 dark:bg-sky-500/15 dark:text-sky-200" : "text-slate-700 ring-slate-300 hover:bg-slate-50",
      )}
    >
      {on && <Check className="h-4 w-4" />}
      {children}
    </button>
  );
}

function Side({
  title,
  sub,
  v,
  set,
  namePh,
  doesPh,
  tried,
}: {
  title: string;
  sub: string;
  v: SetupAnswers["projects"];
  set: (v: SetupAnswers["projects"]) => void;
  namePh: string;
  doesPh: string;
  tried: boolean;
}) {
  return (
    <div className="rounded-2xl p-4 ring-1 ring-slate-200">
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{title}</span>
          <span className="block text-[12px] text-slate-500">{sub}</span>
        </span>
        <Switch checked={v.on} onCheckedChange={(on) => set({ ...v, on })} aria-label={title} />
      </label>
      {v.on && (
        <div className="mt-3 space-y-3">
          <Field label="Business name" error={tried && !v.name.trim() ? "Enter its name, or switch it off." : undefined}>
            <input className={INPUT} value={v.name} onChange={(e) => set({ ...v, name: e.target.value })} placeholder={namePh} maxLength={60} />
          </Field>
          <Field label="What it does">
            <input className={INPUT} value={v.does} onChange={(e) => set({ ...v, does: e.target.value })} placeholder={doesPh} maxLength={120} />
          </Field>
        </div>
      )}
    </div>
  );
}

function Sum({ k, v }: { k: string; v: string }) {
  return (
    <li className="flex gap-3">
      <span className="w-20 shrink-0 text-slate-500">{k}</span>
      <span className="min-w-0 flex-1 font-medium text-slate-900">{v}</span>
    </li>
  );
}
