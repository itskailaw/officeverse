"use client";

import { enableWakeWord } from "./WakeWord";

import { openPlans } from "./BillingGate";
import { useLive } from "@/lib/integrations/client";
import { useEffect, useState } from "react";
import { PlugZap, Database, Users, Download, ImagePlus, Lamp, Moon, RotateCcw, Sun, Sunset, Trash2, User } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import type { LightingMode, UITheme, WallMode } from "@/lib/data/types";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { AppearanceEditor } from "./EmployeeEditor";
import { IntegrationsPanel } from "./Integrations";
import { AIUsageCard } from "./AIUsageCard";
import { SystemHealthCard } from "./SystemHealth";
import { toProfilePhoto } from "./Avatar";
import { PLACES, useWeather, weatherIcon } from "@/lib/office/weather";
import { useT, LANGS } from "@/lib/i18n";
import { playSound } from "@/lib/motion";
import { STYLES, STYLE_IDS, applyStyle } from "@/lib/office/styles";
import { ACHIEVEMENTS } from "@/lib/office/achievements";
import { AppInstallCard } from "./AppInstall";
import { People } from "./People";
import { CEO_EXTRAS } from "@/lib/office/layout";
import { ceoExtrasOn } from "@/lib/data/setup";
import { cn } from "@/lib/utils";

const MAX_UPLOAD = 5 * 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

/** Validate + downscale an image to a compact JPEG data URL. */
export async function toFrameImage(file: File, type: "image/jpeg" | "image/png" = "image/jpeg"): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error("Use a PNG, JPEG or WebP image.");
  if (file.size > MAX_UPLOAD) throw new Error("Image must be under 5 MB.");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL(type, 0.85);
}

interface Health {
  supabase: boolean;
  ai: boolean;
  integrations: number;
}

export function SettingsDialog() {
  const open = useUI((s) => s.dialog === "settings");
  const setUI = useUI((s) => s.set);
  const tab = useUI((s) => s.settingsTab);
  // on a phone the tab row scrolls sideways: keep the open tab in view
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => document.querySelector('[role="tab"][data-state="active"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }));
    return () => cancelAnimationFrame(id);
  }, [open, tab]);
  const toast = useUI((s) => s.toast);
  const s = useOffice();
  const st = s.settings;
  const { t } = useT();
  const [health, setHealth] = useState<Health | null>(null);
  const liveStatus = useLive((x) => x.status);
  const connected = [...new Set((liveStatus?.integrations ?? []).filter((i) => i.status !== "expired").map((i) => (i.provider === "shopee" ? "Shopee" : i.provider === "lazada" ? "Lazada" : i.provider)))];
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, [open]);

  const upload = async (i: number, file?: File) => {
    if (!file) return;
    try {
      const url = await toFrameImage(file);
      const frames = [...st.photoFrames];
      frames[i] = url;
      s.updateSettings({ photoFrames: frames });
      toast("success", "Photo frame updated");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Upload failed");
    }
  };

  const exportData = () => {
    const { companies, departments, employees, tasks, meetings, notifications, audit, settings, furniture } = useOffice.getState();
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), companies, departments, employees, tasks, meetings, notifications, audit, settings, furniture }, null, 2)], {
      type: "application/json",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "officeverse-export.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && setUI({ dialog: null })}>
      <DialogContent title={t("Settings")} description="Office customisation, CEO profile, notifications and data." className="max-w-2xl">
        <Tabs value={tab} onValueChange={(v) => setUI({ settingsTab: v })} className="flex flex-col">
          <div className="overflow-x-auto border-b border-slate-100 px-5 py-2 [scrollbar-width:none]">
            <TabsList className="whitespace-nowrap">
              <TabsTrigger value="office">
                <Lamp /> {t("Office")}
              </TabsTrigger>
              <TabsTrigger value="ceo">
                <User /> {t("CEO")}
              </TabsTrigger>
              <TabsTrigger value="notifications">{t("Notifications")}</TabsTrigger>
              <TabsTrigger value="integrations">
                <PlugZap /> {t("Integrations")}
              </TabsTrigger>
              <TabsTrigger value="people">
                <Users /> {t("People")}
              </TabsTrigger>
              <TabsTrigger value="data">
                <Database /> {t("Data & system")}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="office" className="space-y-5 p-5">
            <div className="flex items-start justify-between gap-4 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">🌐 {t("Language")}</div>
                <div className="text-xs text-slate-500">{t("Menus and labels, and the language your AI staff reply in.")}</div>
              </div>
              <select
                value={st.language ?? "en"}
                onChange={(e) => s.updateSettings({ language: e.target.value as "en" | "ms" | "zh" })}
                className="h-9 shrink-0 rounded-md border border-slate-200 bg-panel px-2 text-sm text-slate-800"
                aria-label="Language"
              >
                {LANGS.map((l) => (
                  <option key={l.v} value={l.v}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <Toggle label="👋 Team waves when I arrive" hint="Everyone waves when you open the office, and again when you come back after a couple of hours." checked={st.welcomeWave !== false} onChange={(v) => s.updateSettings({ welcomeWave: v })} />
            <Toggle label="🚦 Rooms glow with their status" hint="Each department's floor glows green, amber or red from the live figures — urgent parcels, overdue milestones, low ad balance, approvals waiting." checked={st.roomGlow !== false} onChange={(v) => s.updateSettings({ roomGlow: v })} />
            <div className="flex flex-wrap items-center gap-2 rounded-xl px-1 py-1 text-sm">
              <span className="font-medium text-slate-800">🐾 Office pet</span>
              <select value={st.pet?.kind ?? "cat"} onChange={(e) => s.updateSettings({ pet: { ...(st.pet ?? {}), kind: e.target.value as "cat" | "dog" | "rabbit" | "none" } })} className="h-8 rounded-md border border-slate-200 bg-panel px-2 text-xs text-slate-800" aria-label="Office pet">
                <option value="cat">Cat</option>
                <option value="dog">Dog</option>
                <option value="rabbit">Rabbit</option>
                <option value="none">No pet</option>
              </select>
              {(st.pet?.kind ?? "cat") !== "none" && (
                <input
                  defaultValue={st.pet?.name ?? ""}
                  onBlur={(e) => s.updateSettings({ pet: { kind: st.pet?.kind ?? "cat", name: e.target.value.trim().slice(0, 20) || undefined } })}
                  placeholder={(st.pet?.kind ?? "cat") === "dog" ? "Lucky" : (st.pet?.kind ?? "cat") === "rabbit" ? "Mochi" : "Oyen"}
                  className="h-8 w-32 rounded-md border border-slate-200 bg-panel px-2 text-xs text-slate-800"
                  aria-label="Pet's name"
                />
              )}
            </div>
            <Toggle label="☀️ Morning stand-up" hint="On weekdays, the first time you open the office within 3 hours of the time below, the team gathers at the Atrium stage and each gives a one-line update from the live figures." checked={st.standup !== false} onChange={(v) => s.updateSettings({ standup: v })} />
            {st.standup !== false && (
              <label className="ml-1 flex items-center gap-2 text-xs text-muted-foreground">
                Stand-up from
                <input type="time" value={st.standupTime || "09:30"} onChange={(e) => s.updateSettings({ standupTime: e.target.value || "09:30" })} className="rounded-md border bg-background px-2 py-1 text-xs text-foreground" />
                (Malaysia time)
              </label>
            )}
            <Toggle label="🚶 Staff come to tell me about urgent things" hint="When parcels must ship today, someone needs your approval or stock runs low, the right person walks over and tells you. At most one visit every 10 minutes." checked={st.staffVisits !== false} onChange={(v) => s.updateSettings({ staffVisits: v })} />
            <Toggle
              label="🔔 Sounds"
              hint="A soft ding for each new order and a cha-ching when you hit the monthly target."
              checked={!!st.sounds}
              onChange={(v) => {
                s.updateSettings({ sounds: v });
                if (v) playSound("ding", true);
              }}
            />
            <div>
              <Label>Lighting</Label>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    ["day", <Sun key="d" />, "Day"],
                    ["evening", <Sunset key="e" />, "Evening"],
                    ["night", <Moon key="n" />, "Night"],
                    ["auto", <RotateCcw key="a" />, "Auto (MYT)"],
                  ] as [LightingMode, React.ReactNode, string][]
                ).map(([v, icon, label]) => (
                  <Button key={v} variant={st.lighting === v ? "default" : "outline"} size="sm" onClick={() => s.updateSettings({ lighting: v })}>
                    {icon}
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label>Walls</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["full", "Walls up"],
                    ["cutaway", "Cut-away"],
                    ["hidden", "Walls down"],
                  ] as [WallMode, string][]
                ).map(([v, label]) => (
                  <Button key={v} variant={st.walls === v ? "default" : "outline"} size="sm" onClick={() => s.updateSettings({ walls: v })}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label>Office style</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {STYLE_IDS.map((id) => {
                  const d = STYLES[id];
                  const on = (st.officeStyle ?? "classic") === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => s.updateSettings(applyStyle(id))}
                      className={`rounded-xl border p-2 text-left transition ${on ? "border-sky-500 ring-2 ring-sky-400/40" : "border-slate-200 hover:border-slate-400"}`}
                    >
                      <div className="mb-1.5 flex h-7 overflow-hidden rounded-md">
                        <span className="flex-1" style={{ background: d.wallColor }} />
                        <span className="flex-1" style={{ background: d.floorWood }} />
                        <span className="flex-1" style={{ background: d.neon ?? d.accentColor }} />
                        <span className="flex-1" style={{ background: d.grass }} />
                      </div>
                      <div className="text-[12px] font-semibold text-slate-800">
                        {d.emoji} {d.label}
                      </div>
                      <div className="text-[10.5px] leading-tight text-slate-500">{d.blurb}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <ColorSetting label="Wall colour" value={st.wallColor} onChange={(v) => s.updateSettings({ wallColor: v })} />
              <ColorSetting label="Accent / trim" value={st.accentColor} onChange={(v) => s.updateSettings({ accentColor: v })} />
              <ColorSetting label="Wood floors" value={st.floorWood} onChange={(v) => s.updateSettings({ floorWood: v })} />
            </div>
            <div>
              <Label>Interface theme</Label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["light", "Light"],
                    ["dark", "Dark"],
                    ["auto", "Match lighting"],
                  ] as [UITheme, string][]
                ).map(([v, label]) => (
                  <Button key={v} variant={st.uiTheme === v ? "default" : "outline"} size="sm" onClick={() => s.updateSettings({ uiTheme: v })}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div>
              <Label>Company logo (reception screen & top bar)</Label>
              <div className="flex items-center gap-3">
                <label className="flex h-14 w-28 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 hover:border-navy/40">
                  {st.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={st.logoUrl} alt="Logo" className="h-full w-full object-contain p-1" />
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <ImagePlus className="h-4 w-4" /> Upload
                    </span>
                  )}
                  <input
                    type="file"
                    accept={ALLOWED.join(",")}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        s.updateSettings({ logoUrl: await toFrameImage(f, "image/png") });
                        toast("success", "Logo updated");
                      } catch (err) {
                        toast("error", err instanceof Error ? err.message : "Upload failed");
                      }
                    }}
                  />
                </label>
                {st.logoUrl && (
                  <Button variant="ghost" size="sm" onClick={() => s.updateSettings({ logoUrl: null })}>
                    Remove
                  </Button>
                )}
              </div>
            </div>
            <Toggle label="Activity bubbles" hint="Show what each employee is doing above their head." checked={st.showBubbles} onChange={(v) => s.updateSettings({ showBubbles: v })} />
            <Toggle label="Chibi avatars" hint="Bigger heads so faces and expressions show from a distance." checked={st.chibi ?? true} onChange={(v) => s.updateSettings({ chibi: v })} />
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-800">Graphics quality</div>
                <div className="text-xs text-slate-500">Lower it if the office feels slow. Auto picks for your device (phones: Battery saver, iPad: Balanced).</div>
              </div>
              <select
                value={st.graphics ?? "auto"}
                onChange={(e) => s.updateSettings({ graphics: e.target.value as "auto" | "high" | "balanced" | "battery" })}
                className="h-8 shrink-0 rounded-md border border-slate-200 bg-panel px-2 text-xs text-slate-800"
                aria-label="Graphics quality"
              >
                <option value="auto">Auto</option>
                <option value="high">High (sharpest, glossy)</option>
                <option value="balanced">Balanced</option>
                <option value="battery">Battery saver (fastest)</option>
              </select>
            </div>
            <WeatherSetting />
            <Toggle
              label="Festive outfits"
              hint="Baju Raya, CNY red and Deepavali outfits — automatically on the day."
              checked={st.festiveOutfits ?? true}
              onChange={(v) => s.updateSettings({ festiveOutfits: v })}
            />
            <Toggle
              label="“Hey Office” voice commands"
              hint="While the office is open, say “Hey Office, …” to open screens, ask for today's numbers or talk to staff. Siri setup: Integrations tab."
              checked={!!st.wakeWord}
              onChange={(v) => void enableWakeWord(v)}
            />
            <Toggle
              label="Seasonal interface"
              hint="The top bar and windows pick up festive colours (CNY, Raya, Deepavali, Merdeka, Christmas) while decorations are up."
              checked={st.seasonalUI ?? true}
              onChange={(v) => s.updateSettings({ seasonalUI: v })}
            />
            <Toggle
              label="Event camera"
              hint="A small live picture pops up in the corner when something happens (a visitor, the van leaving, a big order)."
              checked={st.eventCam !== false}
              onChange={(v) => s.updateSettings({ eventCam: v })}
            />
            <Toggle
              label="Share cards without RM amounts"
              hint="Share cards (photo mode → Share card) show order counts and goal % only."
              checked={st.shareCardPrivate ?? false}
              onChange={(v) => s.updateSettings({ shareCardPrivate: v })}
            />
            <Toggle
              label="Team uniforms"
              hint="WGS navy polo, Marketing hoodie, Finance shirt & tie, Amare smart casual, Artides apron. Off = everyone's own clothes."
              checked={st.uniforms ?? true}
              onChange={(v) => s.updateSettings({ uniforms: v })}
            />
            <Toggle label="Always show names on tags" hint="Off: just the photo and status dot until you hover." checked={st.showNameTags} onChange={(v) => s.updateSettings({ showNameTags: v })} />
            <Toggle
              label="Ambient office life"
              hint="Employees occasionally take short lounge breaks between work."
              checked={st.ambientLife}
              onChange={(v) => s.updateSettings({ ambientLife: v })}
            />
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" size="sm" onClick={() => (s.resetAppearance(), toast("success", "Appearance reset to default"))}>
                <RotateCcw /> Reset colours & lighting
              </Button>
              <Button variant="outline" size="sm" onClick={() => (s.resetLayout(), toast("success", "Furniture & desks reset to default"))}>
                <RotateCcw /> Reset furniture layout
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="ceo" className="space-y-5 p-5">
            <AchievementsGrid />
            <div>
              <Label>Display name</Label>
              <Input value={st.ceoName} maxLength={40} onChange={(e) => s.updateSettings({ ceoName: e.target.value })} />
            </div>
            <div>
              <Label>Your photo</Label>
              <div className="flex items-center gap-3">
                {st.staffPhotos?.ceo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={st.staffPhotos.ceo} alt="Your photo" className="h-14 w-14 rounded-full object-cover ring-2 ring-amber-400" />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-slate-100 text-2xl ring-2 ring-amber-400">👑</span>
                )}
                <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  {st.staffPhotos?.ceo ? "Change photo" : "Upload photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (!f) return;
                      try {
                        const url = await toProfilePhoto(f);
                        s.updateSettings({ staffPhotos: { ...(st.staffPhotos ?? {}), ceo: url } });
                        toast("success", "Your photo is on your name tag");
                      } catch (err) {
                        toast("error", err instanceof Error ? err.message : "Couldn't use that photo");
                      }
                    }}
                  />
                </label>
                {st.staffPhotos?.ceo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const next = { ...(st.staffPhotos ?? {}) };
                      delete next.ceo;
                      s.updateSettings({ staffPhotos: next });
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Shown on your name tag above your character in the office.</p>
            </div>
            <div>
              <Label>Your avatar</Label>
              <p className="mb-2 text-[11px] text-slate-500">How you look in the office, walk mode, the tour and stand-ups. Changes show right away.</p>
              <AppearanceEditor value={st.ceoAppearance} onChange={(a) => s.updateSettings({ ceoAppearance: a })} />
            </div>
            <CeoFurnishing />
            <div>
              <Label>CEO office photo frames</Label>
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="space-y-1.5">
                    <label className="flex aspect-[4/5] cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-slate-200 bg-slate-50 hover:border-navy/40">
                      {st.photoFrames[i] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={st.photoFrames[i]!} alt={`Frame ${i + 1}`} className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex flex-col items-center gap-1 text-[11px] text-slate-400">
                          <ImagePlus className="h-5 w-5" /> Frame {i + 1}
                        </span>
                      )}
                      <input type="file" accept={ALLOWED.join(",")} className="hidden" onChange={(e) => upload(i, e.target.files?.[0])} />
                    </label>
                    {st.photoFrames[i] && (
                      <button
                        className="w-full text-center text-[11px] text-slate-500 hover:text-red-600"
                        onClick={() => {
                          const f = [...st.photoFrames];
                          f[i] = null;
                          s.updateSettings({ photoFrames: f });
                        }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Frames 1–2 appear on your desk, all three on the shelf. Images are resized to 512 px.</p>
            </div>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-5 p-5">
            <Toggle
              label="Quiet hours"
              hint="Only critical alerts may interrupt you during quiet hours."
              checked={st.quietHours.enabled}
              onChange={(v) => s.updateSettings({ quietHours: { ...st.quietHours, enabled: v } })}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Quiet from</Label>
                <Input type="time" value={st.quietHours.start} onChange={(e) => s.updateSettings({ quietHours: { ...st.quietHours, start: e.target.value } })} />
              </div>
              <div>
                <Label>Until</Label>
                <Input type="time" value={st.quietHours.end} onChange={(e) => s.updateSettings({ quietHours: { ...st.quietHours, end: e.target.value } })} />
              </div>
            </div>
            <div>
              <Label>Daily AI briefing time (MYT)</Label>
              <Input type="time" className="w-40" value={st.briefingTime} onChange={(e) => s.updateSettings({ briefingTime: e.target.value })} />
              <p className="mt-1 text-[11px] text-slate-500">Saved now; the Executive Assistant&apos;s scheduled briefing runs from Phase 4.</p>
            </div>
          </TabsContent>

          <TabsContent value="integrations" className="p-5">
            <IntegrationsPanel />
          </TabsContent>

          <TabsContent value="people" className="p-5">
            <People />
          </TabsContent>

          <TabsContent value="data" className="space-y-5 p-5">
            <button onClick={openPlans} className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs hover:bg-slate-50">
              <span>
                <b className="block text-sm text-slate-800">Plan & billing</b>
                <span className="text-slate-500">Your plan, this month&apos;s use, invoices</span>
              </span>
              <span className="text-sky-700">Open</span>
            </button>
            {useLive.getState().status?.role === "owner" && (
              <a href="/api/export" download className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs hover:bg-slate-50">
                <span>
                  <b className="block text-sm text-slate-800">Download my data</b>
                  <span className="text-slate-500">Orders, sales, staff, settings and chats, as one file</span>
                </span>
                <span className="text-sky-700">Download</span>
              </a>
            )}
            {useLive.getState().status?.operator && (
              <a href="/admin" className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left text-xs hover:bg-slate-50">
                <span>
                  <b className="block text-sm text-slate-800">Admin</b>
                  <span className="text-slate-500">All customers, plans and use (admins only)</span>
                </span>
                <span className="text-sky-700">Open</span>
              </a>
            )}
            <Toggle
              label="Demo mode"
              hint="Shows clearly labelled SAMPLE business data so you can test dashboards. Never mixed with live data."
              checked={st.demoMode}
              onChange={(v) => s.updateSettings({ demoMode: v })}
            />
            <div className="rounded-xl border border-slate-200 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-700">System status</div>
              <StatusRow label="Database & auth (Supabase)" ok={health?.supabase} okText="Configured" offText="Not configured — data stored in this browser" />
              <StatusRow label="AI engine (server-side)" ok={health?.ai} okText="Key configured" offText={useLive.getState().status?.operator === false ? "Being set up by our team" : "Not configured — add AI_API_KEY"} />
              <StatusRow
                label="Marketplace integrations"
                ok={connected.length > 0}
                okText={`${connected.join(" + ")} connected`}
                offText="None connected — Integrations tab"
              />
            </div>
            <SystemHealthCard />
            <AppInstallCard />
            <AIUsageCard />
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" size="sm" onClick={exportData}>
                <Download /> Export data (JSON)
              </Button>
              {confirmReset ? (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      s.resetAll();
                      setConfirmReset(false);
                      toast("success", "All local data reset");
                      setTimeout(() => window.location.reload(), 300);
                    }}
                  >
                    Confirm: erase everything
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" className="text-red-600" onClick={() => setConfirmReset(true)}>
                  <Trash2 /> Reset all data
                </Button>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function StatusRow({ label, ok, okText, offText }: { label: string; ok?: boolean; okText: string; offText: string }) {
  return (
    <div className="flex items-center justify-between py-1 text-xs">
      <span className="text-slate-600">{label}</span>
      {ok ? <Badge variant="success">{okText}</Badge> : <Badge variant="secondary">{offText}</Badge>}
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-sm font-medium text-slate-800">{label}</div>
        {hint && <div className="text-[11px] text-slate-500">{hint}</div>}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}

function ColorSetting({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <Label>{label}</Label>
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-slate-200" />
    </div>
  );
}

/** Office weather: live for a chosen city or your current location, or off. */
function WeatherSetting() {
  const cfg = useOffice((s) => s.settings.weather);
  const update = useOffice((s) => s.updateSettings);
  const toast = useUI((s) => s.toast);
  const w = useWeather((s) => s.w);
  const off = cfg?.mode === "off";
  const placeName = cfg?.place ?? PLACES[0].name;
  const custom = !PLACES.some((p) => p.name === placeName);
  const useHere = () => {
    if (!navigator.geolocation) return toast("error", "This browser can't share your location");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        update({ weather: { mode: "live", lat: pos.coords.latitude, lon: pos.coords.longitude, place: "Your location" } });
        toast("success", "Weather now follows your location");
      },
      () => toast("error", "Location access was blocked — pick a city instead"),
      { timeout: 10_000 },
    );
  };
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="text-sm font-medium text-slate-800">Weather in the office</div>
        <div className="text-xs text-slate-500">
          Rain and clouds follow the live weather {off ? "— off" : `for ${placeName}`}
          {!off && w ? ` (now ${weatherIcon(w)} ${w.temp}°C)` : ""}.
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        <select
          value={off ? "off" : custom ? "custom" : placeName}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "off") return update({ weather: { ...cfg, mode: "off" } });
            if (v === "custom") return useHere();
            const p = PLACES.find((x) => x.name === v)!;
            update({ weather: { mode: "live", lat: p.lat, lon: p.lon, place: p.name } });
          }}
          className="h-8 rounded-md border border-slate-200 bg-panel px-2 text-xs text-slate-800"
          aria-label="Weather location"
        >
          {PLACES.map((p) => (
            <option key={p.name} value={p.name}>
              {p.name}
            </option>
          ))}
          <option value="custom">{custom && !off ? "Your location ✓" : "Use my location…"}</option>
          <option value="off">Off (always clear)</option>
        </select>
      </div>
    </div>
  );
}

/** Your achievements: earned badges in colour, the rest greyed with progress. */
function AchievementsGrid() {
  const stats = useOffice((x) => x.settings.ceoStats) ?? NO_STATS;
  const have = useOffice((x) => x.settings.achievements) ?? NO_IDS;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <Label>Your achievements</Label>
        <span className="text-[11px] text-slate-500">
          {have.length} of {ACHIEVEMENTS.length}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {ACHIEVEMENTS.map((a) => {
          const got = have.includes(a.id);
          const pr = !got && a.progress ? a.progress(stats) : null;
          return (
            <div key={a.id} title={a.how} className={`rounded-xl border p-2 text-center ${got ? "border-amber-300 bg-gradient-to-b from-amber-50 to-white" : "border-slate-200 opacity-70"}`}>
              <div className={`text-2xl ${got ? "" : "grayscale"}`} style={{ fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' }}>
                {a.emoji}
              </div>
              <div className="text-[11px] font-semibold leading-tight text-slate-800">{a.name}</div>
              <div className="text-[10px] leading-tight text-slate-500">{a.how}</div>
              {pr && (
                <div className="mx-auto mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-amber-500" style={{ width: `${(pr[0] / pr[1]) * 100}%` }} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
const NO_STATS = {};
const NO_IDS: string[] = [];

/** Settings → CEO: pick what goes in the CEO office (a new owner starts with just the desk). */
function CeoFurnishing() {
  const furniture = useOffice((x) => x.furniture);
  const furnish = useOffice((x) => x.furnishCeoOffice);
  const toast = useUI((x) => x.toast);
  const on = ceoExtrasOn(furniture);
  const set = (key: string, v: boolean) => {
    furnish(v ? [...on, key] : on.filter((k) => k !== key));
    const label = CEO_EXTRAS.find((x) => x.key === key)?.label ?? "Furniture";
    toast("success", v ? `${label} added to your office` : `${label} taken out`);
  };
  return (
    <div>
      <Label>Furnish your CEO office</Label>
      <p className="mb-2 text-[11px] text-slate-500">Tick what you want in your room. Pieces appear in their usual spot; move them in Edit mode.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CEO_EXTRAS.map((x) => {
          const checked = on.includes(x.key);
          return (
            <label
              key={x.key}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition",
                checked ? "border-sky-400 bg-sky-50 text-sky-900 dark:bg-sky-500/10 dark:text-sky-100" : "border-slate-200 text-slate-700 hover:bg-slate-50",
              )}
            >
              <input type="checkbox" className="h-4 w-4 accent-sky-600" checked={checked} onChange={(e) => set(x.key, e.target.checked)} />
              {x.label}
            </label>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2">
        <Button variant="ghost" size="sm" onClick={() => (furnish(CEO_EXTRAS.map((x) => x.key)), toast("success", "Your office is fully furnished"))}>
          Add everything
        </Button>
        <Button variant="ghost" size="sm" onClick={() => (furnish([]), toast("success", "Back to just your desk"))}>
          Clear the room
        </Button>
      </div>
    </div>
  );
}
