"use client";

import { BillingGate } from "@/components/hud/BillingGate";
import { BriefingShowOverlay, useShow } from "@/components/hud/BriefingShow";
import { ReplayBar, useReplay, useReplayRecorder } from "@/components/office/Replay";
import { useAchievements } from "@/lib/hooks/useAchievements";
import { VideoCall } from "@/components/hud/VideoCall";
import { WakeWord } from "./hud/WakeWord";
import { TvOverlay } from "@/components/office/TvMode";
import { useAmbienceFeed } from "@/lib/hooks/useAmbienceFeed";
import { useSeasonAttr } from "@/lib/hooks/useSeason";
import { PhotoBar, TourCaption } from "@/components/office/Tour";
import { PayoutCheck } from "@/components/hud/PayoutCheck";
import { PriceStudio } from "@/components/hud/PriceStudio";
import { BusinessTracker } from "@/components/hud/BusinessTracker";
import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/lib/motion";
import { useBusinessMoments } from "@/lib/hooks/useBusinessMoments";
import { useWelcomeWave } from "@/lib/hooks/useWelcomeWave";
import { useStaffTalk } from "@/lib/hooks/useStaffTalk";
import { StandupPanel, VisitCard } from "@/components/hud/StandupPanel";
import { EventCamBar } from "@/components/office/Insights";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useSimBridge } from "@/lib/office/useSimBridge";
import { resolveLighting } from "@/lib/office/lighting";
import { recoverInterruptedTasks } from "@/lib/ai/runner";
import { Fulfilment } from "@/components/hud/Fulfilment";
import { Purchases } from "@/components/hud/Purchases";
import { SubtitleStudio } from "@/components/hud/SubtitleStudio";
import { MarketingStudio } from "@/components/hud/MarketingStudio";
import { WelcomeBrief } from "@/components/hud/WelcomeBrief";
import { TabBar } from "@/components/hud/TabBar";
import { StockDialog } from "@/components/hud/StockDialog";
import { TeamMoments } from "@/components/hud/Atmosphere";
import { CommandPalette } from "@/components/hud/CommandPalette";
import { useServiceWorker } from "@/components/hud/AppInstall";
import { bootLiveData, watchLiveData } from "@/lib/integrations/client";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { ensureWorkspace, acceptPendingInvite, startSync } from "@/lib/data/sync";
import { isAuthLink } from "@/lib/auth/confirm";
import { GettingStarted } from "@/components/hud/GettingStarted";
import { LaunchStudio } from "@/components/hud/LaunchStudio";
import { Button } from "@/components/ui/button";
import { BuildPanel, CameraControls, NotificationsPanel, Toasts, Toolbar, TopBar } from "./hud/Chrome";
import { Minimap, TourButton, WelcomeTour } from "./hud/Extras";
import { EmployeePanel } from "./hud/EmployeePanel";
import { ExecutiveDashboard } from "./hud/ExecutiveDashboard";
import { EmployeeEditor } from "./hud/EmployeeEditor";
import { MeetingCallDialog, MeetingPanel } from "./hud/Meeting";
import { SettingsDialog } from "./hud/SettingsDialog";
import { LiteApp } from "./hud/lite/LiteApp";
import { SetupWizard } from "./hud/SetupWizard";
import { ConfirmHost } from "./hud/ConfirmHost";

const OfficeScene = dynamic(() => import("./office/OfficeScene"), {
  ssr: false,
  loading: () => <Loading text="Building your office…" />,
});

function Loading({ text }: { text: string }) {
  return (
    <div className="grid h-full w-full place-items-center bg-gradient-to-b from-slate-100 to-slate-200">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-navy/20 border-t-navy" />
        <div className="text-sm font-medium text-slate-600">{text}</div>
      </div>
    </div>
  );
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Applies the `dark` class for the panels: explicit choice, or follow the office lighting. */
function useThemeClass() {
  const theme = useOffice((s) => s.settings.uiTheme);
  const lighting = useOffice((s) => s.settings.lighting);
  const [tick, setTick] = useState(0);
  const themed = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    const dark = theme === "dark" || (theme === "auto" && resolveLighting(lighting) !== "day");
    const root = document.documentElement;
    if (root.classList.contains("dark") === dark) return;
    // smooth crossfade between light and dark where the browser supports it
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (themed.current && doc.startViewTransition && !reducedMotion()) doc.startViewTransition(() => root.classList.toggle("dark", dark));
    else root.classList.toggle("dark", dark);
    themed.current = true;
  }, [theme, lighting, tick]);
}

type Phase = "booting" | "auth-required" | "ready" | "error";

export default function OfficeApp() {
  useSeasonAttr();
  useAmbienceFeed();
  useAchievements();
  useReplayRecorder();
  useServiceWorker();
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("booting");
  const [error, setError] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [force3D, setForce3D] = useState(false);
  // Lite view on any device: remembered choice, or ?lite in the address
  const [litePref, setLitePref] = useState(false);
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      if (q.has("lite")) localStorage.setItem("ov:lite", q.get("lite") === "0" ? "0" : "1");
      setLitePref(localStorage.getItem("ov:lite") === "1");
    } catch {}
    const on = (e: Event) => {
      const v = (e as CustomEvent<boolean>).detail;
      try {
        localStorage.setItem("ov:lite", v ? "1" : "0");
      } catch {}
      setLitePref(v);
      setForce3D(!v);
    };
    window.addEventListener("ov:lite", on);
    return () => window.removeEventListener("ov:lite", on);
  }, []);
  const [gl, setGl] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const selected = useUI((s) => s.selectedEmployeeId);
  const photo = useUI((s) => s.photo);
  const tour = useUI((s) => s.tour);
  const tv = useUI((s) => s.tv);
  const replaying = useReplay((s) => s.on);
  const showing = useShow((s) => s.on);
  // P: photo mode (menus hidden) · Esc: end the tour / photo mode
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const ui = useUI.getState();
      if (ui.dialog) return;
      if (e.key === "p" || e.key === "P") ui.set({ photo: !ui.photo });
      else if ((e.key === "t" || e.key === "T") && !ui.firstPerson && !ui.tour) ui.set({ tv: !ui.tv });
      else if ((e.key === "h" || e.key === "H") && !ui.firstPerson) ui.set({ holo: !ui.holo });
      else if (e.key === "Escape" && ui.photo) ui.set({ photo: false });
      else if (e.key === "Escape" && ui.tour) ui.set({ tour: false });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useSimBridge();
  useThemeClass();
  useBusinessMoments();
  useWelcomeWave();
  useStaffTalk();

  useEffect(() => {
    setGl(webglAvailable());
    const mq = window.matchMedia("(max-width: 767px)");
    setMobile(mq.matches);
    const on = (e: MediaQueryListEvent) => setMobile(e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // boot: wait for local persistence, then (optionally) connect Supabase
  useEffect(() => {
    let stop: (() => void) | undefined;
    let stopLive: (() => void) | undefined;
    let cancelled = false;
    (async () => {
      if (!useOffice.persist.hasHydrated()) await new Promise<void>((r) => useOffice.persist.onFinishHydration(() => r()));
      const sb = getSupabase();
      recoverInterruptedTasks();
      if (!sb) {
        useOffice.getState().applyTeamUpdates();
        return setPhase("ready");
      }
      // opened from a confirmation email that Supabase sent to the office: hand it to the confirm page
      if (isAuthLink(window.location.search, window.location.hash)) {
        window.location.replace(`/auth/confirm${window.location.search}${window.location.hash}`);
        return;
      }
      const { data } = await sb.auth.getSession();
      if (!data.session) {
        setPhase("auth-required");
        router.replace("/login");
        return;
      }
      setEmail(data.session.user.email ?? null);
      try {
        const joined = await acceptPendingInvite(sb);
        if (joined) useUI.getState().toast(joined.ok ? "success" : "error", joined.text);
        const ws = await ensureWorkspace(sb);
        if (cancelled) return;
        stop = await startSync(sb, ws);
        useOffice.getState().applyTeamUpdates(); // after cloud data is loaded, so the update syncs back up
        setPhase("ready");
        // returning from Shopee's authorisation page?
        const params = new URLSearchParams(window.location.search);
        const back = params.get("shopee") ? "Shopee" : params.get("lazada") ? "Lazada" : null;
        const result = params.get("shopee") ?? params.get("lazada");
        if (back) {
          const ui = useUI.getState();
          if (result === "connected") ui.toast("success", `${back} connected — syncing your orders…`);
          else ui.toast("error", params.get("message") ?? `Couldn't connect ${back}.`);
          ui.set({ dialog: "settings", settingsTab: "integrations" });
          window.history.replaceState(null, "", "/office");
        }
        void bootLiveData().then((err) => err && useUI.getState().toast("error", err));
        stopLive = watchLiveData();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
      stop?.();
      stopLive?.();
    };
  }, [router]);

  if (phase === "booting" || phase === "auth-required") return <Loading text="Opening OfficeVerse…" />;
  if (phase === "error")
    return (
      <div className="grid h-full place-items-center bg-slate-100 p-6">
        <div className="max-w-md rounded-2xl bg-panel p-6 text-center shadow">
          <div className="text-base font-semibold text-slate-900">Couldn&apos;t connect to your workspace</div>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <p className="mt-2 text-xs text-slate-500">Check that the Supabase migration has been applied, then retry.</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );

  const account = supabaseConfigured
    ? {
        email,
        onSignOut: async () => {
          await getSupabase()?.auth.signOut();
          router.replace("/login");
        },
      }
    : undefined;

  const dialogs = (
    <>
      <ExecutiveDashboard />
      <EmployeeEditor />
      <MeetingCallDialog />
      <SettingsDialog />
      <Fulfilment />
      <Purchases />
      <SubtitleStudio />
      <MarketingStudio />
      <LaunchStudio />
      <WelcomeBrief />
      <StockDialog />
      <PayoutCheck />
      <PriceStudio />
      <BusinessTracker />
      <TeamMoments />
      <CommandPalette />
      <Toasts />
      <ConfirmHost />
      <VideoCall />
      <WakeWord />
      <SetupWizard />
      <BillingGate />
    </>
  );

  if (((mobile || litePref) && !force3D) || !gl) {
    return (
      <>
        {!gl && <div className="bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">WebGL is unavailable in this browser — showing the dashboard view.</div>}
        <LiteApp account={account} onOpen3D={() => (gl ? window.dispatchEvent(new CustomEvent("ov:lite", { detail: false })) : undefined)} />
        {selected && (
          <div className="fixed inset-0 z-40">
            <EmployeePanel lite />
          </div>
        )}
        {dialogs}
      </>
    );
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden select-none">
      <div className="absolute inset-0">
        <OfficeScene />
      </div>
      <PhotoBar />
      <TourCaption />
      <TvOverlay />
      <ReplayBar />
      <BriefingShowOverlay />
      <StandupPanel />
      <EventCamBar />
      <VisitCard />
      <div className={photo || tour || tv || replaying || showing ? "hidden" : "pointer-events-none absolute inset-0"}>
        <TopBar account={account} />
        <Toolbar />
        <NotificationsPanel />
        {selected && <EmployeePanel />}
        <MeetingPanel />
        <BuildPanel />
        <CameraControls />
        <Minimap />
        <TabBar />
        <TourButton />
        <GettingStarted />
      </div>
      <WelcomeTour />
      {dialogs}
    </main>
  );
}
