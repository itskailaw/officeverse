"use client";

import { openReplay } from "@/components/office/Replay";
import { WalkHud } from "./WalkHud";
import { NeedsYouButton } from "./NeedsYou";
import { useEffect, useRef, useState } from "react";
import {
  Bell,
  CalendarPlus,
  CheckSquare,
  CheckCircle2,
  Hammer,
  Info,
  LayoutDashboard,
  Minus,
  MousePointer2,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  Settings,
  Tag,
  UserPlus,
  Users,
  XCircle,
  Moon,
  Sun,
  Sunset,
  Clock,
  Layers,
  Pin,
  Search,
} from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { MusicPlayer } from "./MusicPlayer";
import { useHealthPolling } from "./SystemHealth";
import { useTouchLayout } from "@/lib/hooks/useTouchLayout";
import { openWelcome } from "./WelcomeBrief";
import { WeatherChip } from "./Atmosphere";
import { openCommandPalette } from "./CommandPalette";
import { CATALOG } from "@/lib/office/catalog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, klTime, timeAgo } from "@/lib/utils";
import type { LightingMode, WallMode } from "@/lib/data/types";
import { PriorityDot } from "./ExecutiveDashboard";
import { CompanySwitcher, Logo } from "./Extras";
import { useT } from "@/lib/i18n";
import { SEASON_META, useSeason } from "@/lib/hooks/useSeason";
import { liveSources, useLive } from "@/lib/integrations/client";

function Clock24() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return (
    <button
      onClick={openWelcome}
      className="hidden items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-xs tabular-nums text-slate-600 hover:bg-slate-100 md:flex"
      title="Malaysia time — click for today at a glance"
    >
      <Clock className="h-3.5 w-3.5" />
      <span className="hidden lg:inline">{klTime(now, { weekday: "short" })}</span>
      {klTime(now, { hour: "2-digit", minute: "2-digit" })}
      <span className="hidden lg:inline">MYT</span>
    </button>
  );
}

const LIGHT_CYCLE: LightingMode[] = ["day", "evening", "night", "auto"];
const WALL_CYCLE: WallMode[] = ["cutaway", "full", "hidden"];
const LIGHT_ICON = { day: <Sun />, evening: <Sunset />, night: <Moon />, auto: <Clock /> };
const WALL_LABEL = { cutaway: "Cut-away", full: "Walls up", hidden: "Walls down" };

export function TopBar({ authLabel }: { authLabel?: React.ReactNode }) {
  const { t } = useT();
  const settings = useOffice((s) => s.settings);
  const update = useOffice((s) => s.updateSettings);
  const liveSummary = useLive((s) => s.summary);
  const liveShopee = !!liveSummary && (liveSummary.platforms.shopee.connected || liveSummary.platforms.lazada.connected);
  const unread = useOffice((s) => s.notifications.filter((n) => !n.read).length);
  const pendingApprovals = useOffice((s) => s.approvals.filter((a) => a.status === "pending").length);
  // the bell gives a little wiggle whenever something new arrives
  const lastCount = useRef(unread + pendingApprovals);
  const [bellKey, setBellKey] = useState(0);
  useEffect(() => {
    const n = unread + pendingApprovals;
    if (n > lastCount.current) setBellKey((k) => k + 1);
    lastCount.current = n;
  }, [unread, pendingApprovals]);
  const health = useHealthPolling();
  const touch = useTouchLayout();
  const companies = useOffice((s) => s.companies);
  const ui = useUI();
  const season = useSeason();
  return (
    <header className="ov-hudglass ov-seasonbar pointer-events-auto absolute inset-x-3 top-3 z-40 flex h-12 items-center gap-2 rounded-2xl border border-panel/70 bg-panel/90 px-3 shadow-lg backdrop-blur">
      <div className="flex items-center gap-2 pr-2">
        <span className="relative inline-flex h-8 w-8 shrink-0">
          <Logo size={32} />
          {season && (
            <span className="ov-ornament absolute -right-1.5 -top-1.5 text-[13px] leading-none" title={`${SEASON_META[season].label} season`} style={{ fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' }}>
              {SEASON_META[season].emoji}
            </span>
          )}
        </span>
        <div className="hidden whitespace-nowrap leading-tight lg:block">
          <div className="text-sm font-semibold text-slate-900">OfficeVerse</div>
          <div className="hidden text-[10px] text-slate-500 xl:block">{t("Your Business. Your People. Your Universe.")}</div>
        </div>
      </div>
      <CompanySwitcher />
      {liveShopee && (
        <Badge variant="success" title="Shopee data is live">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> LIVE · {liveSources(liveSummary)}
        </Badge>
      )}
      {settings.demoMode ? (
        <Badge variant="demo" className="whitespace-nowrap" title={liveShopee ? "Demo mode is on: areas without live data show labelled sample data" : "Business metrics shown are labelled sample data"}>
          {liveShopee ? "DEMO ON" : (
            <>
              DEMO<span className="hidden lg:inline">&nbsp;MODE</span>
            </>
          )}
        </Badge>
      ) : (
        !liveShopee && <Badge variant="outline">LIVE · no integrations</Badge>
      )}
      {ui.mode === "build" && <Badge variant="warning">{t("BUILD MODE")}</Badge>}
      <div className="ml-auto flex items-center gap-1">
        <Button variant="ghost" size="icon" title="Quick actions (⌘K / Ctrl+K)" onClick={openCommandPalette} aria-label="Quick actions">
          <Search />
        </Button>
        <WeatherChip />
        <Clock24 />
        {!touch && (
        <>
        <Button
          variant="ghost"
          size="sm"
          title="Lighting"
          onClick={() => update({ lighting: LIGHT_CYCLE[(LIGHT_CYCLE.indexOf(settings.lighting) + 1) % LIGHT_CYCLE.length] })}
        >
          {LIGHT_ICON[settings.lighting]}
          <span className="hidden capitalize lg:inline">{t(settings.lighting[0].toUpperCase() + settings.lighting.slice(1))}</span>
        </Button>
        <Button variant="ghost" size="sm" title="Walls" onClick={() => update({ walls: WALL_CYCLE[(WALL_CYCLE.indexOf(settings.walls) + 1) % WALL_CYCLE.length] })}>
          <Layers />
          <span className="hidden lg:inline">{t(WALL_LABEL[settings.walls])}</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Name tags"
          className={settings.showNameTags ? "bg-slate-100" : ""}
          onClick={() => update({ showNameTags: !settings.showNameTags })}
        >
          <Tag />
        </Button>
        </>
        )}
        <MusicPlayer />
        <NeedsYouButton />
        <div className="relative">
          <Button variant="ghost" size="icon" title="Notifications" onClick={() => ui.set({ notificationsOpen: !ui.notificationsOpen })}>
            <Bell key={bellKey} className={bellKey ? "ov-bounce" : undefined} />
          </Button>
          {unread > 0 && (
            <span className="pointer-events-none absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </div>
        {!touch && (
          <Button size="sm" onClick={() => ui.set({ dialog: "dashboard", dashboardTab: "overview" })}>
            <LayoutDashboard />
            <span className="hidden sm:inline">{t("Dashboard")}</span>
          </Button>
        )}
        <div className="relative">
          <Button variant="ghost" size="icon" title={health ? "Settings — System health needs a look" : "Settings"} onClick={() => ui.set({ dialog: "settings" })}>
            <Settings />
          </Button>
          {health && <span className={cn("pointer-events-none absolute right-1 top-1 h-2.5 w-2.5 rounded-full ring-2 ring-white", health === "bad" ? "bg-red-600" : "bg-amber-500")} />}
        </div>
        {authLabel}
      </div>
    </header>
  );
}

export function NotificationsPanel() {
  const open = useUI((s) => s.notificationsOpen);
  const set = useUI((s) => s.set);
  const list = useOffice((s) => s.notifications);
  const markRead = useOffice((s) => s.markRead);
  const markAll = useOffice((s) => s.markAllRead);
  const clear = useOffice((s) => s.clearNotifications);
  const employees = useOffice((s) => s.employees);
  if (!open) return null;
  return (
    <div className="ov-hudglass anim-up pointer-events-auto absolute right-3 top-[68px] z-50 w-[min(380px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-slate-200 bg-panel shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
        <span className="text-sm font-semibold">Notifications</span>
        <div className="flex gap-2 text-[11px]">
          <button className="text-sky-700 hover:underline" onClick={markAll}>
            Mark all read
          </button>
          <button className="text-slate-500 hover:underline" onClick={clear}>
            Clear
          </button>
        </div>
      </div>
      <div className="scrollbar-thin max-h-[60vh] overflow-y-auto">
        {list.length ? (
          list.map((n) => {
            const emp = employees.find((e) => e.id === n.employeeId);
            return (
              <button
                key={n.id}
                onClick={() => {
                  markRead(n.id);
                  if (emp) set({ selectedEmployeeId: emp.id, notificationsOpen: false });
                }}
                className={cn("block w-full border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50", !n.read && "bg-sky-50/50")}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <PriorityDot p={n.priority} />
                  <span className="flex-1">{n.title}</span>
                  {n.demo && <Badge variant="demo">DEMO</Badge>}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{n.body}</p>
                <div className="mt-1 text-[10px] text-slate-400">
                  {emp ? `${emp.name} · ` : ""}
                  {timeAgo(n.createdAt)}
                </div>
              </button>
            );
          })
        ) : (
          <p className="p-6 text-center text-xs text-slate-400">You&apos;re all caught up.</p>
        )}
      </div>
    </div>
  );
}

export function Toolbar() {
  const ui = useUI();
  const touch = useTouchLayout();
  const live = useOffice((s) => s.meetings.some((m) => m.status === "in_progress"));
  const items: { icon: React.ReactNode; short: string; label: string; active?: boolean; onClick: () => void; disabled?: boolean }[] = [
    { icon: <MousePointer2 />, short: "Select", label: "Live mode — click floor to walk", active: ui.mode === "live", onClick: () => ui.set({ mode: "live", selectedFurnitureId: null }) },
    { icon: <Hammer />, short: "Build", label: "Build mode — move furniture", active: ui.mode === "build", onClick: () => ui.set({ mode: "build", selectedEmployeeId: null }) },
    { icon: <CalendarPlus />, short: "Meeting", label: live ? "Meeting in progress" : "Call a meeting", onClick: () => ui.set({ dialog: "meeting-call" }), disabled: live },
    { icon: <UserPlus />, short: "Hire", label: "Hire AI employee", onClick: () => ui.set({ dialog: "hire" }) },
    { icon: <Users />, short: "Team", label: "Team directory", onClick: () => ui.set({ dialog: "dashboard", dashboardTab: "team" }) },
  ];
  return (
    <nav className="ov-hudglass pointer-events-auto absolute left-3 top-1/2 z-30 flex -translate-y-1/2 flex-col gap-1 rounded-2xl border border-panel/70 bg-panel/90 p-1.5 shadow-lg backdrop-blur">
      {items.map((it, i) => (
        <button
          key={i}
          title={it.label}
          aria-label={it.label}
          disabled={it.disabled}
          onClick={it.onClick}
          className={cn(
            "group relative flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 [&_svg]:h-[18px] [&_svg]:w-[18px]",
            touch ? "h-14 w-14" : "h-12 w-12",
            it.active && "bg-navy text-white hover:bg-navy",
          )}
        >
          {it.icon}
          <span className="text-[9.5px] font-semibold leading-none">{it.short}</span>
          <span className="pointer-events-none absolute left-[3.6rem] whitespace-nowrap rounded-md bg-[#0f172a] px-2 py-1 text-[11px] font-normal text-white opacity-0 shadow transition group-hover:opacity-100">
            {it.label}
          </span>
        </button>
      ))}
    </nav>
  );
}

/** Quick-jump camera spots (world coordinates of the v3 floor plan). */
const JUMPS = [
  { label: "Work", title: "Water Guardian team & warehouse", x: 23, z: 4.5, zoom: 28 },
  { label: "Fun", title: "Atrium, kopitiam & game room", x: 22, z: 15, zoom: 26 },
  { label: "CEO", title: "Your CEO suite", x: 45, z: 5, zoom: 40 },
] as const;

export function CameraControls() {
  const camera = useUI((s) => s.camera);
  const fp = useUI((s) => s.firstPerson);
  const setUI = useUI((s) => s.set);
  const touch = useTouchLayout();
  const btn = cn("grid place-items-center rounded-xl text-slate-600 hover:bg-slate-100 [&_svg]:h-4 [&_svg]:w-4", touch ? "h-11 w-11" : "h-9 w-9");
  const walkBtn = (
    <button
      className={cn("flex items-center gap-1 rounded-xl px-2.5 text-xs font-semibold", fp ? "bg-navy text-white" : "text-slate-700 hover:bg-slate-100", touch ? "h-11" : "h-9")}
      title={fp ? "Back to the office view (V or Esc)" : "Walk around in first person (V) — WASD to move, drag to look"}
      onClick={() => setUI({ firstPerson: !fp, mode: "live", selectedFurnitureId: null })}
    >
      👁 {fp ? "Exit walk" : "Walk"}
    </button>
  );
  if (fp)
    return (
      <>
        <WalkHud touch={touch} />
        <div className={cn("ov-hudglass pointer-events-auto absolute right-3 z-20 rounded-2xl border border-panel/70 bg-panel/90 p-1 shadow-lg backdrop-blur", touch ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-3")}>{walkBtn}</div>
      </>
    );
  return (
    <div
      className={cn(
        "ov-hudglass pointer-events-auto absolute right-3 z-20 flex items-center gap-0.5 rounded-2xl border border-panel/70 bg-panel/90 p-1 shadow-lg backdrop-blur",
        touch ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-3",
      )}
    >
      {JUMPS.map((j) => (
        <button
          key={j.label}
          className={cn("rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100", touch ? "h-11" : "h-9")}
          title={`Fly to: ${j.title}`}
          onClick={() => camera({ kind: "focus", x: j.x, z: j.z, zoom: j.zoom })}
        >
          {j.label}
        </button>
      ))}
      {walkBtn}
      {/* phones: the less-used buttons live in a "⋯" menu so the bar fits */}
      <span className="hidden sm:contents">
        <button
          className={cn("rounded-xl px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100", touch ? "h-11" : "h-9")}
          title="Guided tour through every department"
          onClick={() => setUI({ tour: true, firstPerson: false, selectedEmployeeId: null, mode: "live" })}
        >
          🎥 Tour
        </button>
        <button className={btn} title="Photo mode — hide the menus for a clean picture (P)" onClick={() => setUI({ photo: true })}>
          📸
        </button>
        <HoloButton btn={btn} />
        <button className={btn} title="TV mode — big numbers and a slow camera for a wall screen (T)" onClick={() => useUI.getState().set({ tv: true })}>
          📺
        </button>
        <button
          className={btn}
          title="Day replay — watch today again"
          onClick={() => {
            if (!openReplay()) useUI.getState().toast("info", "Nothing to replay yet — the office records every 2 minutes while it's open.");
          }}
        >
          ⏪
        </button>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <button className={btn} title="Rotate left (Q)" onClick={() => camera({ kind: "rotate", dir: -1 })}>
          <RotateCcw />
        </button>
        <button className={btn} title="Rotate right (E)" onClick={() => camera({ kind: "rotate", dir: 1 })}>
          <RotateCw />
        </button>
      </span>
      <button className={btn} title="Zoom out (-)" onClick={() => camera({ kind: "zoom", dir: -1 })}>
        <Minus />
      </button>
      <button className={btn} title="Zoom in (+)" onClick={() => camera({ kind: "zoom", dir: 1 })}>
        <Plus />
      </button>
      <span className="hidden sm:contents">
        <button className={btn} title="Back to your start view" onClick={() => camera({ kind: "reset" })}>
          <Scan />
        </button>
        <StartViewButton btn={btn} />
      </span>
      <MoreMenu btn={btn} touch={touch} />
    </div>
  );
}

/** Hologram mode toggle (H). */
function HoloButton({ btn }: { btn: string }) {
  const on = useUI((s) => s.holo);
  return (
    <button className={cn(btn, on && "bg-[#0ea5e9] text-white hover:bg-[#0284c7]")} title="Hologram mode — live charts above each room (H)" aria-pressed={on} onClick={() => useUI.getState().set({ holo: !on })}>
      🔮
    </button>
  );
}

/** Phone-only "⋯" menu: tour, photo, rotate, reset view. */
function MoreMenu({ btn, touch }: { btn: string; touch: boolean }) {
  const [open, setOpen] = useState(false);
  const camera = useUI((s) => s.camera);
  const setUI = useUI((s) => s.set);
  const item = cn("flex w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 [&_svg]:h-4 [&_svg]:w-4", touch ? "h-11" : "h-9");
  const run = (f: () => void) => () => {
    f();
    setOpen(false);
  };
  return (
    <div className="relative sm:hidden">
      <button className={cn(btn, open && "bg-slate-100")} title="More" aria-label="More" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="text-lg leading-none">⋯</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="ov-pop absolute bottom-full right-0 z-50 mb-2 w-48 rounded-2xl border border-panel/70 bg-panel p-1 shadow-xl">
            <button className={item} onClick={run(() => setUI({ tour: true, firstPerson: false, selectedEmployeeId: null, mode: "live" }))}>
              🎥 Guided tour
            </button>
            <button className={item} onClick={run(() => setUI({ photo: true }))}>
              📸 Photo mode
            </button>
            <button className={item} onClick={run(() => camera({ kind: "rotate", dir: -1 }))}>
              <RotateCcw /> Rotate left
            </button>
            <button className={item} onClick={run(() => camera({ kind: "rotate", dir: 1 }))}>
              <RotateCw /> Rotate right
            </button>
            <button className={item} onClick={run(() => camera({ kind: "reset" }))}>
              <Scan /> Back to start view
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function BuildPanel() {
  const mode = useUI((s) => s.mode);
  const selected = useUI((s) => s.selectedFurnitureId);
  const set = useUI((s) => s.set);
  const item = useOffice((s) => s.furniture.find((f) => f.id === selected));
  const move = useOffice((s) => s.moveFurniture);
  const reset = useOffice((s) => s.resetLayout);
  const toast = useUI((s) => s.toast);
  if (mode !== "build") return null;
  return (
    <div className="anim-up pointer-events-auto absolute bottom-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-200 bg-panel/95 px-3 py-2 shadow-xl backdrop-blur">
      <Hammer className="h-4 w-4 text-amber-600" />
      <span className="text-xs text-slate-700">
        {item ? (
          <>
            <b>{CATALOG[item.type].label}</b> selected — drag to move, <b>R</b> to rotate
          </>
        ) : (
          "Build mode: drag furniture to rearrange. Employees re-route automatically."
        )}
      </span>
      {item && (
        <Button size="sm" variant="outline" onClick={() => move(item.id, item.x, item.z, (item.rot + Math.PI / 2) % (Math.PI * 2))}>
          <RotateCw /> Rotate
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => (reset(), toast("success", "Layout reset"))}>
        Reset layout
      </Button>
      <Button size="sm" onClick={() => set({ mode: "live", selectedFurnitureId: null })}>
        Done
      </Button>
    </div>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  const [hover, setHover] = useState(false);
  const list = toasts.slice(-4).reverse(); // newest on top
  return (
    <div
      className="pointer-events-none fixed right-3 top-[72px] z-[60] w-[min(380px,calc(100vw-1.5rem))]"
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      aria-live="polite"
    >
      <div className="relative" style={{ height: list.length ? (hover ? list.length * 52 : 52 + Math.min(2, list.length - 1) * 8) : 0, transition: "height .25s" }}>
        {list.map((t, i) => (
          <ToastCard key={t.id} t={t} i={i} spread={hover} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </div>
  );
}

/** One alert card: stacked behind newer ones (fanned out on hover), tap or swipe sideways to dismiss. */
function ToastCard({ t, i, spread, onDismiss }: { t: { id: number; kind: string; text: string; action?: { label: string; run: () => void } }; i: number; spread: boolean; onDismiss: () => void }) {
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const moved = useRef(false);
  const y = spread ? i * 52 : i * 8;
  const scale = spread ? 1 : 1 - i * 0.04;
  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " " || e.key === "Escape") && onDismiss()}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("[data-toast-action]")) return;
        start.current = e.clientX;
        moved.current = false;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (start.current == null) return;
        const d = e.clientX - start.current;
        if (Math.abs(d) > 4) moved.current = true;
        setDx(d);
      }}
      onPointerUp={(e) => {
        if ((e.target as HTMLElement).closest("[data-toast-action]")) return;
        const far = Math.abs(dx) > 90;
        start.current = null;
        if (far || !moved.current) onDismiss();
        else setDx(0);
      }}
      onPointerCancel={() => {
        start.current = null;
        setDx(0);
      }}
      className={cn(
        "pointer-events-auto absolute inset-x-0 top-0 flex touch-pan-y items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium shadow-lg",
        t.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : t.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-panel text-slate-700",
      )}
      style={{
        transform: `translate(${dx}px, ${y}px) scale(${scale})`,
        opacity: Math.max(0, 1 - Math.abs(dx) / 220) * (spread || i === 0 ? 1 : 0.92 - i * 0.12),
        zIndex: 10 - i,
        transition: start.current == null ? "transform .3s cubic-bezier(.2,.9,.3,1), opacity .3s" : "none",
        animation: i === 0 ? "ov-slide-in-corner .32s cubic-bezier(.2,.9,.3,1)" : undefined,
        transformOrigin: "top center",
      }}
    >
      {t.kind === "error" ? <XCircle className="h-4 w-4 shrink-0" /> : t.kind === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Info className="h-4 w-4 shrink-0" />}
      <span className={cn("min-w-0 flex-1", !spread && i > 0 && "truncate")}>{t.text}</span>
      {t.action && (
        <button
          type="button"
          data-toast-action
          onClick={(e) => {
            e.stopPropagation();
            t.action!.run();
            onDismiss();
          }}
          className="shrink-0 rounded-lg bg-[#0f172a] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#1e293b]"
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}

/** Save the current camera view as the view OfficeVerse opens with (Shift+click or the menu item restores the default). */
function StartViewButton({ btn }: { btn: string }) {
  const saved = useOffice((s) => !!s.settings.startView);
  const camera = useUI((s) => s.camera);
  return (
    <button
      className={cn(btn, saved && "text-sky-700")}
      title={saved ? "Save this view as your start view (Shift+click: go back to the default start view)" : "Save this view as your start view"}
      onClick={(e) => {
        if (e.shiftKey && saved) {
          useOffice.getState().updateSettings({ startView: null });
          useUI.getState().toast("info", "Start view reset to the default");
          camera({ kind: "reset" });
          return;
        }
        camera({ kind: "save" });
      }}
    >
      <Pin />
    </button>
  );
}
