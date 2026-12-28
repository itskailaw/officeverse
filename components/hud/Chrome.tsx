"use client";

import { openReplay } from "@/components/office/Replay";
import { WalkHud } from "./WalkHud";
import { NeedsYouButton } from "./NeedsYou";
import { QuickRefresh } from "./QuickRefresh";
import { Fragment, useEffect, useRef, useState } from "react";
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
  Camera,
  ChevronDown,
  Eye,
  Footprints,
  History,
  LogOut,
  Power,
  Map as MapIcon,
  PinOff,
  Rotate3d,
  Route,
  Sparkles,
  Tv,
  UserRound,
} from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { askConfirm } from "@/lib/confirm";
import { createPortal } from "react-dom";
import { stopSpeaking } from "@/lib/hooks/useVoice";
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
import { CompanySwitcher, Logo, useMinimap } from "./Extras";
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

export type Account = { email: string | null; onSignOut: () => void };

export function TopBar({ account }: { account?: Account }) {
  const { t } = useT();
  const settings = useOffice((s) => s.settings);
  const liveSummary = useLive((s) => s.summary);
  const liveShopee = !!liveSummary && (liveSummary.platforms.shopee.connected || liveSummary.platforms.lazada.connected);
  const syncing = useLive((s) => s.syncing);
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
        {/* search: a wide "Search… ⌘K" field on big screens, an icon elsewhere */}
        <button
          type="button"
          onClick={openCommandPalette}
          title="Search or jump to anything (⌘K / Ctrl+K)"
          aria-label="Search or jump to anything"
          className="mr-1 hidden h-8 w-52 items-center gap-2 rounded-lg bg-slate-100/80 px-2.5 text-xs text-slate-500 transition hover:bg-slate-200/80 hover:text-slate-700 xl:flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">{t("Search or jump to…")}</span>
          <kbd className="rounded border border-slate-300 px-1 font-sans text-[10px] text-slate-500">⌘K</kbd>
        </button>
        <Button variant="ghost" size="icon" className="xl:hidden" title="Search or jump to anything (⌘K / Ctrl+K)" onClick={openCommandPalette} aria-label="Search or jump to anything">
          <Search />
        </Button>
        {/* status: weather · time · what needs you, read as one group */}
        <div className="flex items-center gap-0.5 rounded-lg px-0.5">
          <WeatherChip />
          <Clock24 />
          <NeedsYouButton />
        </div>
        {liveShopee && <QuickRefresh icon disabled={syncing} />}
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
        <AccountMenu account={account} health={health} />
        <ExitButton account={account} />
      </div>
    </header>
  );
}

/** Exit in the corner: asks first, lets the last changes save, then signs out (or closes the office in local mode). */
function ExitButton({ account }: { account?: Account }) {
  const { t } = useT();
  const [bye, setBye] = useState<"leaving" | "gone" | null>(null);
  const leave = async () => {
    const ok = await askConfirm({
      title: t("Leave OfficeVerse?"),
      message: account
        ? t("Your work is saved. You'll be signed out on this device and sign in again next time.")
        : t("Your work is saved in this browser. The office closes until you come back."),
      confirmLabel: account ? t("Sign out & exit") : t("Exit"),
      danger: true,
    });
    if (!ok) return;
    setBye("leaving");
    stopSpeaking();
    useUI.getState().set({ dialog: null, tv: false, firstPerson: false, tour: false, callWith: null });
    // the cloud save runs ~0.7 s after the last change: give it time to finish
    await new Promise((r) => setTimeout(r, 1200));
    if (account) account.onSignOut();
    else setBye("gone");
  };
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => void leave()}
        title={t("Exit OfficeVerse")}
        aria-label={t("Exit OfficeVerse")}
        className="ml-0.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
      >
        <Power />
        <span className="hidden 2xl:inline">{t("Exit")}</span>
      </Button>
      {bye &&
        createPortal(
        <div className="fixed inset-0 z-[90] grid place-items-center bg-[#020617]/85 p-6 text-center text-white backdrop-blur-md">
          <div className="ov-rise">
            <div className="text-4xl">👋</div>
            <div className="mt-3 text-xl font-bold">{bye === "leaving" ? t("Saving and signing out…") : t("See you soon!")}</div>
            {bye === "gone" ? (
              <>
                <p className="mt-1 text-sm text-slate-300">{t("You can close this tab now.")}</p>
                <Button className="mt-5" onClick={() => setBye(null)}>
                  {t("Back to the office")}
                </Button>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-300">{t("Your work is saved.")}</p>
            )}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}

/** Avatar button: Settings, system health and sign out live here, away from everyday buttons. */
function AccountMenu({ account, health }: { account?: Account; health: "bad" | "warn" | null }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const go = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  const initial = account?.email?.trim()[0]?.toUpperCase();
  const item = "flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-slate-700 hover:bg-slate-100 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={health ? "Account and settings — system health needs a look" : "Account and settings"}
        aria-expanded={open}
        aria-haspopup="menu"
        title={account?.email ? `Signed in as ${account.email}` : "Account and settings"}
        className={cn("relative flex h-9 items-center gap-0.5 rounded-lg pl-1 pr-0.5 text-slate-600 hover:bg-slate-100", open && "bg-slate-100")}
      >
        <span className="grid h-7 w-7 place-items-center rounded-full bg-navy text-xs font-semibold text-white">{initial ?? <UserRound className="h-4 w-4" />}</span>
        <ChevronDown className="h-3.5 w-3.5" />
        {health && <span className={cn("pointer-events-none absolute left-6 top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white", health === "bad" ? "bg-red-600" : "bg-amber-500")} />}
      </button>
      {open && (
        <div role="menu" className="anim-up absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-panel p-1.5 shadow-2xl">
          {account?.email && <div className="truncate px-2.5 pb-1.5 pt-1 text-[11px] text-slate-500">{t("Signed in as")} {account.email}</div>}
          <button role="menuitem" className={item} onClick={go(() => useUI.getState().set({ dialog: "settings" }))}>
            <Settings /> {t("Settings")}
          </button>
          {health && (
            <button role="menuitem" className={item} onClick={go(() => useUI.getState().set({ dialog: "settings", settingsTab: "data" }))}>
              <span className={cn("ml-1 mr-0.5 h-2 w-2 shrink-0 rounded-full", health === "bad" ? "bg-red-600" : "bg-amber-500")} />
              {t("System health needs a look")}
            </button>
          )}
          {account && (
            <>
              <div className="my-1 h-px bg-slate-100" />
              <button role="menuitem" className={cn(item, "text-red-700 hover:bg-red-50")} onClick={go(account.onSignOut)}>
                <LogOut /> {t("Sign out")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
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
        <Fragment key={i}>
        {/* tools above the line, things that open a panel below it */}
        {i === 2 && <span className="mx-2 my-0.5 h-px bg-slate-200" aria-hidden />}
        <button
          title={it.label}
          aria-label={it.label}
          disabled={it.disabled}
          onClick={it.onClick}
          aria-pressed={i < 2 ? !!it.active : undefined}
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
        </Fragment>
      ))}
    </nav>
  );
}

/** Quick-jump camera spots (world coordinates of the v3 floor plan). */
const JUMPS = [
  { label: "Work", title: "Shop team & warehouse", x: 23, z: 4.5, zoom: 28 },
  { label: "Fun", title: "Atrium, kopitiam & game room", x: 22, z: 15, zoom: 26 },
  { label: "CEO", title: "Your CEO suite", x: 45, z: 5, zoom: 40 },
] as const;

const HUD_GLASS = "ov-hudglass pointer-events-auto absolute z-20 rounded-2xl border border-panel/70 bg-panel/90 shadow-lg backdrop-blur";

/**
 * The bottom of the screen, split by job:
 *  - centre dock: where to look (Work / Fun / CEO), how to move (Overview / Walk / Tour), music and View options
 *  - right stack: zoom and the floor plan
 * In Build mode the centre dock steps aside for the build panel.
 */
export function CameraControls() {
  const camera = useUI((s) => s.camera);
  const fp = useUI((s) => s.firstPerson);
  const building = useUI((s) => s.mode === "build");
  const setUI = useUI((s) => s.set);
  const touch = useTouchLayout();
  const { t } = useT();
  const bottom = touch ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-3";
  const walk = () => setUI({ firstPerson: !fp, mode: "live", selectedFurnitureId: null });
  if (fp)
    return (
      <>
        <WalkHud touch={touch} />
        <div className={cn(HUD_GLASS, "right-3 p-1", bottom)}>
          <DockButton touch={touch} on icon={<Footprints />} label={t("Exit walk")} title="Back to the office view (V or Esc)" onClick={walk} />
        </div>
      </>
    );
  const nav = cn("grid place-items-center rounded-xl text-slate-600 hover:bg-slate-100 [&_svg]:h-4 [&_svg]:w-4", touch ? "h-11 w-11" : "h-9 w-9");
  return (
    <>
      {!building && (
        <div className={cn(HUD_GLASS, "left-1/2 flex -translate-x-1/2 items-center gap-0.5 p-1", bottom)}>
          <div role="group" aria-label="Fly to" className="flex items-center gap-0.5 rounded-xl bg-slate-100/70 p-0.5">
            {JUMPS.map((j) => (
              <button
                key={j.label}
                className={cn("rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-panel hover:shadow-sm", touch ? "h-10" : "h-8")}
                title={`Fly to: ${j.title}`}
                onClick={() => camera({ kind: "focus", x: j.x, z: j.z, zoom: j.zoom })}
              >
                {t(j.label)}
              </button>
            ))}
          </div>
          <DockDivider />
          <DockButton touch={touch} on icon={<Rotate3d />} label={t("Overview")} title="Office overview — click to go back to your start view" onClick={() => camera({ kind: "reset" })} />
          <DockButton touch={touch} icon={<Footprints />} label={t("Walk")} title="Walk around in first person (V) — WASD to move, drag to look" onClick={walk} />
          <DockButton
            touch={touch}
            icon={<Route />}
            label={t("Tour")}
            title="Guided tour through every department"
            onClick={() => setUI({ tour: true, firstPerson: false, selectedEmployeeId: null, mode: "live" })}
          />
          <DockDivider />
          <MusicPlayer placement="up" />
          <ViewMenu touch={touch} />
        </div>
      )}
      <div className={cn(HUD_GLASS, "right-3 flex flex-col gap-0.5 p-1", bottom)}>
        <button className={nav} title="Zoom in (+)" aria-label="Zoom in" onClick={() => camera({ kind: "zoom", dir: 1 })}>
          <Plus />
        </button>
        <button className={nav} title="Zoom out (-)" aria-label="Zoom out" onClick={() => camera({ kind: "zoom", dir: -1 })}>
          <Minus />
        </button>
        <span className="mx-1.5 my-0.5 h-px bg-slate-200" aria-hidden />
        <MinimapToggle className={nav} />
      </div>
    </>
  );
}

function DockDivider() {
  return <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden />;
}

function DockButton({ icon, label, title, onClick, on, touch }: { icon: React.ReactNode; label: string; title: string; onClick: () => void; on?: boolean; touch: boolean }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={label}
      aria-pressed={on ?? false}
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
        touch ? "h-11" : "h-9",
        on ? "bg-navy text-white hover:bg-navy/90" : "text-slate-700 hover:bg-slate-100",
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function MinimapToggle({ className }: { className: string }) {
  const open = useMinimap((s) => s.open);
  return (
    <button
      className={cn(className, open && "bg-navy text-white hover:bg-navy/90")}
      title={open ? "Hide the floor plan" : "Show the floor plan"}
      aria-label="Floor plan"
      aria-pressed={open}
      onClick={() => useMinimap.getState().setOpen(!open)}
    >
      <MapIcon />
    </button>
  );
}

const LIGHT_CYCLE: LightingMode[] = ["day", "evening", "night", "auto"];
const WALL_CYCLE: WallMode[] = ["cutaway", "full", "hidden"];
const LIGHT_ICON = { day: <Sun />, evening: <Sunset />, night: <Moon />, auto: <Clock /> };
const LIGHT_LABEL = { day: "Day", evening: "Evening", night: "Night", auto: "Auto" } as const;
const WALL_LABEL = { cutaway: "Cut-away", full: "Walls up", hidden: "Walls down" };

/** "View ▾": everything about how the office looks, plus the occasional extras (photo, TV, replay, rotate, start view). */
function ViewMenu({ touch }: { touch: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const settings = useOffice((s) => s.settings);
  const update = useOffice((s) => s.updateSettings);
  const holo = useUI((s) => s.holo);
  const camera = useUI((s) => s.camera);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);
  const close = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  const savedStart = !!settings.startView;
  const row = cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-slate-700 hover:bg-slate-100 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0", touch ? "h-11" : "h-9");
  const hint = (k: string) => <kbd className="ml-auto rounded border border-slate-200 px-1 font-sans text-[10px] text-slate-500">{k}</kbd>;
  const value = (v: string) => <span className="ml-auto text-xs font-medium text-sky-700">{v}</span>;
  const toggle = (on: boolean) => (
    <span className={cn("relative ml-auto h-[18px] w-8 shrink-0 rounded-full transition", on ? "bg-navy" : "bg-slate-300")} aria-hidden>
      <span className={cn("absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all", on ? "left-4" : "left-0.5")} />
    </span>
  );
  return (
    <div ref={box} className="relative">
      <DockButton
        touch={touch}
        on={open}
        icon={<Eye />}
        label={t("View")}
        title="View options — lighting, walls, name tags, photo & TV mode"
        onClick={() => setOpen((o) => !o)}
      />
      {open && (
        <div role="menu" className="anim-up absolute bottom-full right-0 z-50 mb-2 w-72 rounded-2xl border border-slate-200 bg-panel p-1.5 shadow-2xl">
          <div className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t("Office")}</div>
          <button role="menuitem" className={row} onClick={() => update({ lighting: LIGHT_CYCLE[(LIGHT_CYCLE.indexOf(settings.lighting) + 1) % LIGHT_CYCLE.length] })}>
            {LIGHT_ICON[settings.lighting]} {t("Lighting")} {value(t(LIGHT_LABEL[settings.lighting]))}
          </button>
          <button role="menuitem" className={row} onClick={() => update({ walls: WALL_CYCLE[(WALL_CYCLE.indexOf(settings.walls) + 1) % WALL_CYCLE.length] })}>
            <Layers /> {t("Walls")} {value(t(WALL_LABEL[settings.walls]))}
          </button>
          <button role="menuitemcheckbox" aria-checked={settings.showNameTags} className={row} onClick={() => update({ showNameTags: !settings.showNameTags })}>
            <Tag /> {t("Name tags")} {toggle(settings.showNameTags)}
          </button>
          <button role="menuitemcheckbox" aria-checked={holo} className={row} title="Live charts above each room (H)" onClick={() => useUI.getState().set({ holo: !holo })}>
            <Sparkles /> {t("Hologram charts")} {toggle(holo)}
          </button>
          <div className="my-1 h-px bg-slate-100" />
          <div className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{t("Camera")}</div>
          <button role="menuitem" className={row} onClick={close(() => useUI.getState().set({ photo: true }))}>
            <Camera /> {t("Photo mode")} {hint("P")}
          </button>
          <button role="menuitem" className={row} onClick={close(() => useUI.getState().set({ tv: true }))}>
            <Tv /> {t("TV mode")} {hint("T")}
          </button>
          <button
            role="menuitem"
            className={row}
            onClick={close(() => {
              if (!openReplay()) useUI.getState().toast("info", "Nothing to replay yet — the office records every 2 minutes while it's open.");
            })}
          >
            <History /> {t("Replay today")}
          </button>
          <button role="menuitem" className={row} onClick={() => camera({ kind: "rotate", dir: -1 })}>
            <RotateCcw /> {t("Rotate left")} {hint("Q")}
          </button>
          <button role="menuitem" className={row} onClick={() => camera({ kind: "rotate", dir: 1 })}>
            <RotateCw /> {t("Rotate right")} {hint("E")}
          </button>
          <button role="menuitem" className={row} onClick={close(() => camera({ kind: "save" }))}>
            <Pin /> {t("Save this view as my start view")}
          </button>
          {savedStart && (
            <button
              role="menuitem"
              className={row}
              onClick={close(() => {
                useOffice.getState().updateSettings({ startView: null });
                useUI.getState().toast("info", "Start view reset to the default");
                camera({ kind: "reset" });
              })}
            >
              <PinOff /> {t("Use the default start view")}
            </button>
          )}
        </div>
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
      className="pointer-events-none fixed right-3 top-[calc(72px+env(safe-area-inset-top))] z-[60] w-[min(380px,calc(100vw-1.5rem))]"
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
