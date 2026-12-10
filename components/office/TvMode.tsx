"use client";

// TV / big-screen mode: for a wall TV in the real office. The menus hide, the camera drifts
// slowly between a wide view of the campus and the busiest rooms, and a glass band at the
// bottom shows today's numbers, the clock and the latest news.

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { useLive } from "@/lib/integrations/client";
import { ROOMS, OFFICE_W, OFFICE_D } from "@/lib/office/layout";
import { demoEcommerce } from "@/lib/data/demo";
import { tvShots, type TvShot } from "@/lib/office/tv";

const SHOT_S = 13;
const BLEND_S = 3;

/** The slow cinematic camera. */
export function TvRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const shots = useMemo<TvShot[]>(() => tvShots(ROOMS, OFFICE_W, OFFICE_D), []);
  const st = useRef({ t: 0, i: 0, from: new THREE.Vector3(), fromLook: new THREE.Vector3(), look: new THREE.Vector3(OFFICE_W / 2, 0, OFFICE_D / 2), want: new THREE.Vector3(), wantLook: new THREE.Vector3() });
  const pose = (s: TvShot, k: number, out: THREE.Vector3) => {
    const a = s.angle + k * s.sweep;
    return out.set(s.x + Math.sin(a) * s.r, s.h, s.z + Math.cos(a) * s.r);
  };
  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    const S = st.current;
    S.t += Math.min(dt, 0.1);
    if (S.t > SHOT_S) {
      S.from.copy(c.position);
      S.fromLook.copy(S.look);
      S.t = 0;
      S.i = (S.i + 1) % shots.length;
    }
    const s = shots[S.i];
    const k = S.t / SHOT_S;
    const want = pose(s, k, S.want);
    const wantLook = S.wantLook.set(s.x, 0.6, s.z);
    if (S.from.lengthSq() === 0) S.from.copy(want);
    const b = Math.min(1, S.t / BLEND_S);
    const e = b * b * (3 - 2 * b);
    c.position.lerpVectors(S.from, want, e);
    S.look.lerpVectors(S.fromLook.lengthSq() ? S.fromLook : wantLook, wantLook, e);
    c.lookAt(S.look);
  });
  return <PerspectiveCamera ref={cam} makeDefault fov={38} near={0.5} far={600} position={[OFFICE_W / 2, 40, OFFICE_D + 50]} />;
}

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** The numbers band, clock and news ticker shown over the 3D view. */
export function TvOverlay() {
  const on = useUI((s) => s.tv);
  const summary = useLive((s) => s.summary);
  const demo = useOffice((s) => s.settings.demoMode);
  const target = useOffice((s) => s.settings.salesTarget);
  const notes = useOffice((s) => s.notifications);
  const approvals = useOffice((s) => s.approvals.filter((a) => a.status === "pending").length);
  const now = useClock();
  // full screen while on; Esc (or leaving full screen) ends TV mode
  useEffect(() => {
    if (!on) return;
    const el = document.documentElement;
    if (!document.fullscreenElement) void el.requestFullscreen?.().catch(() => {});
    const off = () => {
      if (!document.fullscreenElement) useUI.getState().set({ tv: false });
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && useUI.getState().set({ tv: false });
    document.addEventListener("fullscreenchange", off);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("fullscreenchange", off);
      window.removeEventListener("keydown", key);
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    };
  }, [on]);
  if (!on) return null;
  const e = !summary && demo ? demoEcommerce() : null;
  const today = summary?.today.revenue ?? (e ? e.today.shopee + e.today.lazada : 0);
  const orders = summary?.today.orders ?? null;
  const mtd = summary?.monthToDate.revenue ?? e?.mtd ?? 0;
  const toShip = summary?.toPack.total ?? (e ? e.parcels.shopee + e.parcels.lazada : 0);
  const urgent = summary?.toPack.urgent ?? 0;
  const pct = target ? Math.min(999, Math.round((mtd / target) * 100)) : null;
  const time = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", hour: "numeric", minute: "2-digit" }).format(now);
  const date = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long" }).format(now);
  const news = notes.slice(0, 8).map((n) => n.title);
  const tiles: { label: string; value: string; sub?: string; tone?: string }[] = [
    { label: "Sales today", value: RM(today), sub: orders != null ? `${orders} orders` : undefined },
    { label: "Month to date", value: RM(mtd), sub: pct != null ? `${pct}% of target` : undefined, tone: pct != null && pct >= 100 ? "#4ade80" : undefined },
    { label: "To ship", value: String(toShip), sub: urgent ? `${urgent} must go today` : "nothing urgent", tone: urgent ? "#f87171" : undefined },
    { label: "Approvals", value: String(approvals), sub: approvals ? "waiting" : "all clear", tone: approvals ? "#fbbf24" : undefined },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 z-40 text-white">
      <div className="absolute left-8 top-7 flex items-center gap-3 rounded-2xl bg-[#020617]/45 px-4 py-2.5 backdrop-blur-md">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f43f5e] opacity-70" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-[#f43f5e]" />
        </span>
        <span className="text-lg font-bold tracking-wide">OfficeVerse</span>
        <span className="text-sm font-semibold text-[#cbd5e1]">LIVE</span>
      </div>
      <div className="absolute right-8 top-6 rounded-2xl bg-[#020617]/45 px-5 py-2 text-right backdrop-blur-md">
        <div className="text-4xl font-extrabold tabular-nums leading-tight">{time}</div>
        <div className="text-sm text-[#cbd5e1]">{date}</div>
      </div>
      <div className="absolute inset-x-8 bottom-7">
        <div className="grid grid-cols-4 gap-4">
          {tiles.map((t) => (
            <div key={t.label} className="rounded-3xl border border-white/20 bg-[#0f172a]/55 px-6 py-4 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-[#93c5fd]">{t.label}</div>
              <div className="mt-1 text-[clamp(1.6rem,3vw,3rem)] font-extrabold tabular-nums leading-none" style={t.tone ? { color: t.tone } : undefined}>
                {t.value}
              </div>
              {t.sub && <div className="mt-1 text-sm text-[#cbd5e1]">{t.sub}</div>}
            </div>
          ))}
        </div>
        {news.length > 0 && (
          <div className="mt-3 overflow-hidden rounded-full bg-[#020617]/55 py-2 backdrop-blur-md">
            <div className="ov-ticker flex w-max gap-12 whitespace-nowrap pl-6 text-sm text-[#e2e8f0]">
              {[...news, ...news].map((n, i) => (
                <span key={i}>• {n}</span>
              ))}
            </div>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={() => useUI.getState().set({ tv: false })}
        className="pointer-events-auto absolute right-8 top-28 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80 opacity-0 backdrop-blur transition hover:opacity-100 focus:opacity-100"
      >
        Exit TV mode (Esc)
      </button>
    </div>
  );
}
