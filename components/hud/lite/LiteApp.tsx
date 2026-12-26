"use client";

// OfficeVerse Lite — the iPhone app. No 3D: five tabs at the bottom (Home, Orders, Team, Inbox,
// More), big touch targets, today's numbers first, and a talk button to ask the office anything.
// The windows it opens (packing, approvals, stock…) are the same ones the full office uses.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Box,
  Boxes,
  Briefcase,
  CalendarPlus,
  ChevronRight,
  ClipboardList,
  Home,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Mic,
  MoreHorizontal,
  Network,
  Package,
  PackagePlus,
  Power,
  Printer,
  Receipt,
  RefreshCw,
  Rocket,
  Search,
  Settings,
  Sun,
  Tag,
  Users,
  Video,
} from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { demoEcommerce, formatMYR } from "@/lib/data/demo";
import { askConfirm } from "@/lib/confirm";
import { useT } from "@/lib/i18n";
import { cn, timeAgo } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "../Avatar";
import { Logo } from "../Extras";
import { StatusBadge } from "../EmployeePanel";
import { openWelcome } from "../WelcomeBrief";
import { openTracker } from "../BusinessTracker";
import { useBizNames } from "@/lib/hooks/useBizNames";
import { openMarketing } from "../MarketingStudio";
import { openLaunch } from "@/components/hud/LaunchStudio";
import { openCommandPalette } from "../CommandPalette";
import { goTo, useNeedsYou } from "../NeedsYou";
import { AskSheet } from "./AskSheet";
import type { Account } from "../Chrome";

type Tab = "home" | "orders" | "team" | "inbox" | "more";
const TAB_KEY = "ov:lite-tab";

/** Today's numbers: live when connected, sample numbers in demo mode, otherwise nothing. */
function useNumbers() {
  const live = useLive((s) => s.summary);
  const demo = useOffice((s) => s.settings.demoMode);
  const target = useOffice((s) => s.settings.salesTarget);
  return useMemo(() => {
    if (live)
      return {
        sample: false,
        today: live.today.revenue,
        orders: live.today.orders,
        yesterday: live.yesterday?.revenue ?? null,
        mtd: live.monthToDate.revenue,
        toProcess: live.toPack.readyToShip,
        toShip: live.toPack.processed,
        urgent: live.toPack.urgent,
        target: target ?? null,
      };
    if (!demo) return null;
    const e = demoEcommerce();
    return {
      sample: true,
      today: e.today.shopee + e.today.lazada,
      orders: e.today.orders,
      yesterday: e.yesterday.shopee + e.yesterday.lazada,
      mtd: e.mtd,
      toProcess: e.parcels.shopee,
      toShip: e.parcels.lazada,
      urgent: 0,
      target: target ?? null,
    };
  }, [live, demo, target]);
}

export function LiteApp({ onOpen3D, account }: { onOpen3D: () => void; account?: Account }) {
  const { t } = useT();
  const [tab, setTabState] = useState<Tab>("home");
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    try {
      const v = sessionStorage.getItem(TAB_KEY) as Tab | null;
      if (v) setTabState(v);
    } catch {}
    // `?debug=1`: the same test hooks as the 3D office
    if (new URLSearchParams(window.location.search).has("debug")) {
      const w = window as unknown as Record<string, unknown>;
      w.__ovUI = useUI;
      w.__ovOffice = useOffice;
      w.__ovLive = useLive;
    }
  }, []);
  const setTab = (v: Tab) => {
    setTabState(v);
    try {
      sessionStorage.setItem(TAB_KEY, v);
    } catch {}
    scroller.current?.scrollTo({ top: 0 });
  };
  const n = useNumbers();
  const needs = useNeedsYou();
  const unread = useOffice((s) => s.notifications.filter((x) => !x.read).length);
  const demo = useOffice((s) => s.settings.demoMode);
  const scroller = useRef<HTMLDivElement>(null);

  // pull down to refresh (new orders, drop-off scans, today's numbers)
  const startY = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const owner = useLive((s) => s.status?.role) === "owner";
  const refresh = async () => {
    setRefreshing(true);
    try {
      if (owner) await fetch("/api/fulfil/orders", { method: "POST" }).catch(() => {});
      await useLive.getState().loadSummary(true);
      useUI.getState().toast("success", t("Up to date"));
    } finally {
      setRefreshing(false);
      setPull(0);
    }
  };
  const touch = {
    onTouchStart: (e: React.TouchEvent) => {
      startY.current = (scroller.current?.scrollTop ?? 0) <= 0 && !refreshing ? e.touches[0].clientY : null;
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (startY.current == null) return;
      const d = e.touches[0].clientY - startY.current;
      setPull(d > 0 ? Math.min(96, d * 0.45) : 0);
    },
    onTouchEnd: () => {
      if (startY.current == null) return;
      startY.current = null;
      if (pull >= 64) {
        setPull(56);
        void refresh();
      } else setPull(0);
    },
  };

  const titles: Record<Tab, string> = { home: "OfficeVerse", orders: t("Orders"), team: t("Team"), inbox: t("Inbox"), more: t("More") };
  const toPack = n ? n.toProcess + n.toShip : 0;
  const tabs: { id: Tab; label: string; icon: React.ReactNode; badge?: number; alert?: boolean }[] = [
    { id: "home", label: t("Home"), icon: <Home /> },
    { id: "orders", label: t("Orders"), icon: <Package />, badge: toPack || undefined, alert: !!n?.urgent },
    { id: "team", label: t("Team"), icon: <Users /> },
    { id: "inbox", label: t("Inbox"), icon: <Bell />, badge: needs.length + unread || undefined, alert: needs.some((x) => x.tone === "red") },
    { id: "more", label: t("More"), icon: <MoreHorizontal /> },
  ];

  return (
    <div className="flex h-dvh flex-col bg-slate-50">
      <header className="z-10 flex shrink-0 items-center gap-2 border-b border-slate-200 bg-panel/95 px-4 pb-2.5 pt-[calc(0.6rem+env(safe-area-inset-top))] backdrop-blur">
        {tab === "home" ? <Logo size={30} /> : null}
        <div className="min-w-0 flex-1 truncate text-[17px] font-bold text-slate-900">{titles[tab]}</div>
        {demo && <Badge variant="demo">DEMO</Badge>}
        <button onClick={() => openCommandPalette()} className="grid h-10 w-10 place-items-center rounded-full text-slate-600 active:bg-slate-100" aria-label={t("Search")}>
          <Search className="h-5 w-5" />
        </button>
      </header>

      <div ref={scroller} {...touch} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div
          aria-hidden={!refreshing}
          className="pointer-events-none flex items-end justify-center overflow-hidden text-[11px] font-semibold text-slate-500"
          style={{ height: pull, transition: startY.current == null ? "height .35s cubic-bezier(.3,1.5,.5,1)" : "none" }}
        >
          <span className="mb-2 flex items-center gap-1.5">
            <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} style={refreshing ? undefined : { transform: `rotate(${pull * 3.2}deg)` }} />
            {refreshing ? t("Refreshing…") : pull >= 64 ? t("Release to refresh") : t("Pull to refresh")}
          </span>
        </div>
        <div className="space-y-4 p-4 pb-28">
          {tab === "home" && <HomeTab n={n} onAsk={() => setAsk(true)} go={setTab} />}
          {tab === "orders" && <OrdersTab n={n} />}
          {tab === "team" && <TeamTab />}
          {tab === "inbox" && <InboxTab />}
          {tab === "more" && <MoreTab onOpen3D={onOpen3D} account={account} />}
        </div>
      </div>

      {/* talk button: above the tab bar, thumb height (Home has its own Ask row) */}
      {tab !== "home" && <button
        onClick={() => setAsk(true)}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-[0_12px_30px_-8px_rgba(79,70,229,0.7)] active:scale-95"
        aria-label={t("Ask OfficeVerse")}
      >
        <Mic className="h-6 w-6" />
      </button>}

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label={t("Sections")}>
        <div className="mx-auto flex max-w-lg">
          {tabs.map((x) => (
            <button
              key={x.id}
              onClick={() => setTab(x.id)}
              aria-current={tab === x.id ? "page" : undefined}
              className={cn(
                "relative flex h-[3.6rem] flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium [&_svg]:h-6 [&_svg]:w-6",
                tab === x.id ? "text-sky-600" : "text-slate-500",
              )}
            >
              {x.icon}
              {x.label}
              {!!x.badge && (
                <span className={cn("absolute left-1/2 top-1 ml-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold text-white", x.alert ? "bg-red-600" : "bg-sky-600")}>
                  {x.badge > 99 ? "99+" : x.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {ask && <AskSheet onClose={() => setAsk(false)} />}
    </div>
  );
}

// ─────────────────────────────── Home

type Numbers = ReturnType<typeof useNumbers>;

function HomeTab({ n, onAsk, go }: { n: Numbers; onAsk: () => void; go: (t: Tab) => void }) {
  const { t, lang } = useT();
  const ceoName = useOffice((s) => s.settings.ceoName);
  const needs = useNeedsYou();
  const set = useUI((s) => s.set);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greet = t(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
  const vs = n && n.yesterday ? Math.round(((n.today - n.yesterday) / n.yesterday) * 100) : null;
  const pct = n && n.target ? Math.min(100, Math.round((n.mtd / n.target) * 100)) : null;
  return (
    <>
      <div>
        <div className="text-[22px] font-bold leading-tight text-slate-900">
          {greet}, {ceoName?.split(" ")[0] || t("Boss")} 👋
        </div>
        <div className="text-[13px] text-slate-500">
          {new Date().toLocaleDateString(lang === "zh" ? "zh-CN" : lang === "ms" ? "ms-MY" : "en-MY", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" })}
        </div>
      </div>

      {/* hero: sales today */}
      <div className="rounded-3xl bg-gradient-to-br from-sky-600 to-indigo-700 p-5 text-white shadow-lg">
        <div className="flex items-center text-[12px] font-semibold uppercase tracking-wider text-white/75">
          {t("Sales today")}
          {n?.sample && <span className="ml-2 rounded bg-white/20 px-1.5 py-0.5 text-[9px]">SAMPLE</span>}
        </div>
        <div className="mt-1 text-[34px] font-extrabold tabular-nums leading-none">{n ? formatMYR(n.today) : "—"}</div>
        <div className="mt-2 text-[13px] text-white/85">
          {n ? `${n.orders} ${t("orders")}` : t("Connect Shopee or Lazada in More → Settings")}
          {vs != null && <span className={cn("ml-2 font-semibold", vs >= 0 ? "text-emerald-300" : "text-rose-300")}>{`${vs >= 0 ? "▲" : "▼"} ${Math.abs(vs)}% ${t("vs yesterday")}`}</span>}
        </div>
        {n && (
          <div className="mt-4">
            <div className="flex justify-between text-[12px] text-white/80">
              <span>
                {t("This month")} · <b className="text-white">{formatMYR(n.mtd)}</b>
              </span>
              {pct != null && <span>{pct}%</span>}
            </div>
            {pct != null && (
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-emerald-300" style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* the one thing to do now */}
      {needs[0] && needs[0].tone !== "sky" && (
        <button
          onClick={() => goTo(needs[0].go)}
          className={cn("flex w-full items-center gap-3 rounded-2xl p-4 text-left text-white shadow-md active:opacity-90", needs[0].tone === "red" ? "bg-red-600" : "bg-amber-500")}
        >
          <span className="text-2xl">{needs[0].icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/80">{t("Do this now")}</span>
            <span className="block text-[16px] font-bold leading-tight">{needs[0].title}</span>
          </span>
          <ChevronRight className="h-5 w-5 text-white/80" />
        </button>
      )}

      {/* parcels */}
      <div className="grid grid-cols-2 gap-3">
        <BigTile label={t("To arrange")} value={n ? n.toProcess : null} onClick={() => set({ dialog: "fulfil", fulfilStage: "process" })} />
        <BigTile label={t("To ship")} value={n ? n.toShip : null} sub={n?.urgent ? `${n.urgent} ${t("urgent")}` : undefined} warn={!!n?.urgent} onClick={() => set({ dialog: "fulfil", fulfilStage: "ship" })} />
      </div>

      {/* what needs you */}
      {!(needs.length === 1 && needs[0].tone !== "sky") && (
      <Section title={t("Needs you")} action={needs.length > 4 ? { label: t("See all"), onClick: () => go("inbox") } : undefined}>
        {needs.length ? (
          needs.slice(needs[0]?.tone === "sky" ? 0 : 1, 4).map((x) => <NeedRow key={x.id} icon={x.icon} title={x.title} sub={x.sub} tone={x.tone} onClick={() => goTo(x.go)} />)
        ) : (
          <div className="px-4 py-5 text-center text-sm text-slate-500">✅ {t("All clear — nothing waiting for you.")}</div>
        )}
      </Section>
      )}

      {/* ask */}
      <button onClick={onAsk} className="flex w-full items-center gap-3 rounded-2xl bg-panel p-4 text-left shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-white">
          <Mic className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-slate-900">{t("Ask OfficeVerse")}</span>
          <span className="block truncate text-[12px] text-slate-500">{t("“How many parcels to ship?”")}</span>
        </span>
        <ChevronRight className="h-5 w-5 text-slate-300" />
      </button>

      <button onClick={() => openWelcome()} className="flex w-full items-center gap-3 rounded-2xl bg-panel p-4 text-left shadow-sm ring-1 ring-slate-200 active:bg-slate-50">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-orange-500 text-white">
          <Sun className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-slate-900">{t("Today's briefing")}</span>
          <span className="block truncate text-[12px] text-slate-500">{t("Sophia's summary of the day")}</span>
        </span>
        <ChevronRight className="h-5 w-5 text-slate-300" />
      </button>
    </>
  );
}

// ─────────────────────────────── Orders

function OrdersTab({ n }: { n: Numbers }) {
  const { t } = useT();
  const set = useUI((s) => s.set);
  const owner = useLive((s) => s.status?.role) === "owner";
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <BigTile label={t("To arrange")} value={n ? n.toProcess : null} onClick={() => set({ dialog: "fulfil", fulfilStage: "process" })} />
        <BigTile label={t("To ship")} value={n ? n.toShip : null} sub={n?.urgent ? `${n.urgent} ${t("urgent")}` : undefined} warn={!!n?.urgent} onClick={() => set({ dialog: "fulfil", fulfilStage: "ship" })} />
      </div>
      {!owner && <p className="text-center text-[12px] text-slate-500">{t("Only the workspace owner can arrange shipments and print labels.")}</p>}
      <Section title={t("Packing")}>
        <Row icon={<Package />} tone="bg-sky-500" title={t("Arrange drop-off")} sub={t("Confirm with the courier")} onClick={() => set({ dialog: "fulfil", fulfilStage: "process" })} />
        <Row icon={<Printer />} tone="bg-indigo-500" title={t("Print airway bills")} sub={t("Labels and packing list")} onClick={() => set({ dialog: "fulfil", fulfilStage: "ship" })} />
      </Section>
      <Section title={t("Records")}>
        <Row icon={<ClipboardList />} tone="bg-emerald-500" title={t("Order history")} sub={t("Past orders")} onClick={() => set({ dialog: "purchases" })} />
        <Row icon={<Receipt />} tone="bg-teal-600" title={t("Payout check")} sub={t("Fees and payouts")} onClick={() => set({ dialog: "payouts" })} />
        <Row icon={<Tag />} tone="bg-amber-500" title={t("Prices & margin")} sub={t("Profit per item")} onClick={() => set({ dialog: "prices" })} />
      </Section>
      <Section title={t("Stock")}>
        <Row icon={<Boxes />} tone="bg-cyan-600" title={t("Stock levels")} sub={t("Counts and days left")} onClick={() => goTo("stock")} />
        <Row icon={<PackagePlus />} tone="bg-sky-700" title={t("Stock in")} sub={t("Deliveries and invoices")} onClick={() => goTo("stockin")} />
      </Section>
    </>
  );
}

// ─────────────────────────────── Team

function TeamTab() {
  const { t } = useT();
  const all = useOffice((s) => s.employees);
  const chats = useOffice((s) => s.chatMessages);
  const set = useUI((s) => s.set);
  const [q, setQ] = useState("");
  const people = useMemo(() => {
    const last = new Map<string, { at: string; text: string }>();
    for (const m of chats) {
      const p = last.get(m.employeeId);
      if (!p || m.createdAt > p.at) last.set(m.employeeId, { at: m.createdAt, text: m.content });
    }
    const needle = q.trim().toLowerCase();
    return all
      .filter((e) => e.active && (!needle || `${e.name} ${e.title}`.toLowerCase().includes(needle)))
      .map((e) => ({ e, last: last.get(e.id) ?? null }))
      .sort((a, b) => (b.last?.at ?? "").localeCompare(a.last?.at ?? "") || a.e.name.localeCompare(b.e.name));
  }, [all, chats, q]);
  return (
    <>
      <div className="flex h-11 items-center gap-2 rounded-xl bg-slate-200/60 px-3">
        <Search className="h-4 w-4 text-slate-500" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Find someone")} className="min-w-0 flex-1 bg-transparent text-[15px] text-slate-800 outline-none placeholder:text-slate-500" />
      </div>
      <div className="overflow-hidden rounded-2xl bg-panel ring-1 ring-slate-200">
        {people.map(({ e, last }) => (
          <div key={e.id} className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-0">
            <button onClick={() => set({ selectedEmployeeId: e.id, panelTab: "chat" })} className="flex min-w-0 flex-1 items-center gap-3 text-left active:opacity-70">
              <Avatar id={e.id} appearance={e.appearance} size={44} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[15px] font-semibold text-slate-900">{e.name}</span>
                  {last && <span className="ml-auto shrink-0 text-[11px] text-slate-400">{timeAgo(last.at)}</span>}
                </span>
                <span className="block truncate text-[12.5px] text-slate-500">{last ? last.text.replace(/[*#_`>]/g, "").slice(0, 80) : e.title}</span>
              </span>
            </button>
            <StatusBadge status={e.status} />
            <button onClick={() => set({ callWith: e.id })} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sky-600 active:bg-sky-50" aria-label={`${t("Video call")} ${e.name}`}>
              <Video className="h-[18px] w-[18px]" />
            </button>
          </div>
        ))}
        {!people.length && <div className="px-4 py-6 text-center text-sm text-slate-500">{t("Nobody matches that.")}</div>}
      </div>
    </>
  );
}

// ─────────────────────────────── Inbox

function InboxTab() {
  const { t } = useT();
  const needs = useNeedsYou();
  const notes = useOffice((s) => s.notifications);
  const employees = useOffice((s) => s.employees);
  const markRead = useOffice((s) => s.markRead);
  const markAllRead = useOffice((s) => s.markAllRead);
  const [open, setOpen] = useState<string | null>(null);
  const unread = notes.filter((x) => !x.read).length;
  return (
    <>
      <Section title={t("Needs you")}>
        {needs.length ? (
          needs.map((x) => <NeedRow key={x.id} icon={x.icon} title={x.title} sub={x.sub} tone={x.tone} onClick={() => goTo(x.go)} />)
        ) : (
          <div className="px-4 py-5 text-center text-sm text-slate-500">✅ {t("All clear — nothing waiting for you.")}</div>
        )}
      </Section>
      <Section title={t("Notifications")} action={unread ? { label: t("Mark all read"), onClick: markAllRead } : undefined}>
        {notes.length ? (
          notes.slice(0, 60).map((x) => {
            const who = employees.find((e) => e.id === x.employeeId);
            const expanded = open === x.id;
            return (
              <button
                key={x.id}
                onClick={() => {
                  setOpen(expanded ? null : x.id);
                  if (!x.read) markRead(x.id);
                }}
                className="flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 active:bg-slate-50"
              >
                <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", x.read ? "bg-transparent" : x.priority === "critical" ? "bg-red-500" : x.priority === "important" ? "bg-amber-500" : "bg-sky-500")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className={cn("min-w-0 flex-1 text-[14px] leading-snug text-slate-900", !x.read && "font-semibold", !expanded && "line-clamp-2")}>{x.title}</span>
                    <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(x.createdAt)}</span>
                  </span>
                  {who && <span className="block text-[11.5px] text-slate-500">{who.name}</span>}
                  {expanded && x.body && <span className="mt-1 block whitespace-pre-wrap text-[13px] text-slate-600">{x.body}</span>}
                </span>
              </button>
            );
          })
        ) : (
          <div className="px-4 py-5 text-center text-sm text-slate-500">{t("No notifications yet.")}</div>
        )}
      </Section>
    </>
  );
}

// ─────────────────────────────── More

function MoreTab({ onOpen3D, account }: { onOpen3D: () => void; account?: Account }) {
  const { t } = useT();
  const biz = useBizNames();
  const set = useUI((s) => s.set);
  const leave = async () => {
    const ok = await askConfirm({
      title: t("Leave OfficeVerse?"),
      message: account ? t("Your work is saved. You'll be signed out on this device and sign in again next time.") : t("Your work is saved in this browser. The office closes until you come back."),
      confirmLabel: account ? t("Sign out & exit") : t("Exit"),
      danger: true,
    });
    if (!ok) return;
    await new Promise((r) => setTimeout(r, 1200)); // let the last change finish saving
    if (account) account.onSignOut();
    else window.location.replace("about:blank");
  };
  return (
    <>
      <Section title={t("Business")}>
        <Row icon={<LayoutDashboard />} tone="bg-indigo-500" title={t("Dashboard")} sub={t("Sales, ads, profit")} onClick={() => set({ dialog: "dashboard", dashboardTab: "overview" })} />
        <Row icon={<Rocket />} tone="bg-emerald-600" title={t("New product launch")} sub={t("Photo in, listing out")} onClick={openLaunch} />
        <Row icon={<Megaphone />} tone="bg-pink-500" title={t("Marketing Studio")} sub={t("Listings, replies, campaigns")} onClick={() => openMarketing("listing")} />
        {(biz.projectsOn || biz.servicesOn) && (
          <Row icon={<Briefcase />} tone="bg-amber-600" title={[biz.projectsOn && biz.projects, biz.servicesOn && biz.services].filter(Boolean).join(" & ")} sub={t("Projects, quotations and jobs")} onClick={() => openTracker(biz.projectsOn ? "projects" : "jobs")} />
        )}
      </Section>
      <Section title={t("Team")}>
        <Row icon={<Network />} tone="bg-violet-500" title={t("Org chart")} onClick={() => set({ dialog: "dashboard", dashboardTab: "org" })} />
        <Row icon={<MessageSquare />} tone="bg-slate-500" title={t("Team & scorecards")} onClick={() => set({ dialog: "dashboard", dashboardTab: "team" })} />
        <Row icon={<CalendarPlus />} tone="bg-slate-600" title={t("Call a meeting")} onClick={() => set({ dialog: "meeting-call" })} />
      </Section>
      <Section title={t("App")}>
        <Row icon={<Settings />} tone="bg-slate-500" title={t("Settings")} sub={t("Shops, alerts, language")} onClick={() => set({ dialog: "settings" })} />
        <Row icon={<Mic />} tone="bg-sky-600" title={t("Set up Siri")} sub={t("“Hey Siri, OfficeVerse”")} onClick={() => set({ dialog: "settings", settingsTab: "integrations" })} />
        <Row icon={<Box />} tone="bg-emerald-600" title={t("Open the full 3D office")} sub={t("Best on a computer")} onClick={onOpen3D} />
      </Section>
      <button onClick={() => void leave()} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-panel py-3.5 text-[15px] font-semibold text-red-600 shadow-sm ring-1 ring-slate-200 active:bg-red-50">
        <Power className="h-[18px] w-[18px]" /> {account ? t("Sign out & exit") : t("Exit")}
      </button>
    </>
  );
}

// ─────────────────────────────── bits

function Section({ title, action, children }: { title: string; action?: { label: string; onClick: () => void }; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center px-1">
        <div className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">{title}</div>
        {action && (
          <button onClick={action.onClick} className="ml-auto text-[13px] font-semibold text-sky-600">
            {action.label}
          </button>
        )}
      </div>
      <div className="overflow-hidden rounded-2xl bg-panel shadow-sm ring-1 ring-slate-200">{children}</div>
    </section>
  );
}

function Row({ icon, tone, title, sub, onClick }: { icon: React.ReactNode; tone: string; title: string; sub?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex min-h-[3.5rem] w-full items-center gap-3 border-b border-slate-100 px-3.5 py-2.5 text-left last:border-0 active:bg-slate-50">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white [&_svg]:h-[18px] [&_svg]:w-[18px]", tone)}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium text-slate-900">{title}</span>
        {sub && <span className="block truncate text-[12px] text-slate-500">{sub}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </button>
  );
}

function NeedRow({ icon, title, sub, tone, onClick }: { icon: string; title: string; sub?: string; tone: "red" | "amber" | "sky"; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 border-b border-slate-100 px-3.5 py-3 text-left last:border-0 active:bg-slate-50">
      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-lg", tone === "red" ? "bg-red-100" : tone === "amber" ? "bg-amber-100" : "bg-sky-100")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={cn("block text-[14.5px] font-semibold", tone === "red" ? "text-red-700" : "text-slate-900")}>{title}</span>
        {sub && <span className="block truncate text-[12px] text-slate-500">{sub}</span>}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </button>
  );
}

function BigTile({ label, value, sub, warn, onClick }: { label: string; value: number | null; sub?: string; warn?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("rounded-2xl p-4 text-left shadow-sm ring-1 active:scale-[0.98]", warn ? "bg-red-50 ring-red-200" : "bg-panel ring-slate-200")}>
      <div className={cn("text-[30px] font-extrabold tabular-nums leading-none", warn ? "text-red-700" : "text-slate-900")}>{value ?? "—"}</div>
      <div className="mt-1.5 text-[13px] font-medium text-slate-600">{label}</div>
      {sub && <div className="text-[12px] font-semibold text-red-600">{sub}</div>}
    </button>
  );
}
