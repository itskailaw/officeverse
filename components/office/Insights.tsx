"use client";

// Office insights in 3D: hologram mode (live charts above each room), the picture-in-picture
// event camera, and milestone trophies on the Hall of Fame shelf.

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Html, Hud, OrthographicCamera, PerspectiveCamera, useFBO } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useLive } from "@/lib/integrations/client";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { ROOMS } from "@/lib/office/layout";
import { artidesSummary, amareSummary } from "@/lib/data/business";
import { useEventCam } from "@/lib/office/eventcam";
import { newTrophies } from "@/lib/office/trophies";
import { demoEcommerce } from "@/lib/data/demo";
import { mat, makeScreenTexture } from "./materials";

const RM = (n: number) => `RM ${Math.round(n).toLocaleString("en-MY")}`;
const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());

// ---------------------------------------------------------------- 10. hologram mode
type Holo = { room: string; title: string; big: string; sub?: string; spark?: number[]; tone?: "ok" | "warn" | "bad" };

function Spark({ v }: { v: number[] }) {
  if (v.length < 2) return null;
  const mx = Math.max(...v, 1);
  const pts = v.map((y, i) => `${((i / (v.length - 1)) * 118 + 1).toFixed(1)},${(38 - (y / mx) * 34).toFixed(1)}`).join(" ");
  return (
    <svg width="120" height="40" viewBox="0 0 120 40" className="mt-1 block">
      <polyline points={`1,39 ${pts} 119,39`} fill="rgba(56,189,248,0.25)" stroke="none" />
      <polyline points={pts} fill="none" stroke="#7dd3fc" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function Holograms() {
  const on = useUI((s) => s.holo);
  const summary = useLive((s) => s.summary);
  const demo = useOffice((s) => s.settings.demoMode);
  const artides = useOffice((s) => s.settings.artides);
  const amare = useOffice((s) => s.settings.amare);
  const approvals = useOffice((s) => s.approvals.filter((a) => a.status === "pending").length);
  const beams = useRef<THREE.Group>(null);
  const items = useMemo<Holo[]>(() => {
    const out: Holo[] = [];
    const e = !summary && demo ? demoEcommerce() : null;
    const days = summary ? summary.days.slice(-14).map((d) => d.revenue) : e ? e.days.slice(-14).map((d) => d.shopee + d.lazada) : [];
    if (summary || e) {
      out.push({ room: "wgs", title: "Sales today", big: RM(summary?.today.revenue ?? (e ? e.today.shopee + e.today.lazada : 0)), sub: `${summary?.today.orders ?? "—"} orders · 14 days`, spark: days });
      const u = summary?.toPack.urgent ?? 0;
      out.push({ room: "warehouse", title: "To ship", big: String(summary?.toPack.total ?? (e ? e.parcels.shopee + e.parcels.lazada : 0)), sub: u ? `${u} must go today` : "nothing urgent", tone: u ? "bad" : "ok" });
      const m = summary?.profit?.total.margin;
      out.push({ room: "finance", title: "Month to date", big: RM(summary?.monthToDate.revenue ?? e?.mtd ?? 0), sub: m != null ? `${m.toFixed(1)}% margin` : "margin needs costs", tone: m != null && m < 15 ? "warn" : "ok" });
      const ads = summary?.ads.shopee?.balance;
      if (ads != null) out.push({ room: "marketing", title: "Shopee Ads", big: RM(ads), sub: ads < 30 ? "top up soon" : "balance", tone: ads < 30 ? "warn" : "ok" });
    }
    const today = klToday();
    const as = artides && (artides.projects.length || artides.quotes.length) ? artidesSummary(artides, today) : null;
    if (as) out.push({ room: "artides", title: "Projects", big: String(as.activeProjects), sub: `${RM(as.pipelineValue)} in quotes`, tone: as.overdueMilestones ? "bad" : "ok" });
    const ms = amare && amare.jobs.length ? amareSummary(amare, today) : null;
    if (ms) out.push({ room: "amare", title: "Jobs", big: String(ms.jobsInProgress), sub: `${ms.dueThisWeek} due this week`, tone: ms.overdue.length ? "bad" : "ok" });
    out.push({ room: "ceo", title: "Approvals", big: String(approvals), sub: approvals ? "waiting on you" : "all clear", tone: approvals ? "warn" : "ok" });
    return out;
  }, [summary, demo, artides, amare, approvals]);
  useFrame(({ clock }) => {
    beams.current?.children.forEach((b, i) => {
      ((b as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.12 + Math.sin(clock.elapsedTime * 2 + i) * 0.04;
    });
  });
  if (!on) return null;
  return (
    <group>
      <group ref={beams}>
        {items.map((h) => {
          const r = ROOMS.find((x) => x.id === h.room);
          if (!r) return null;
          return (
            <mesh key={h.room} position={[(r.x0 + r.x1) / 2, 2, (r.z0 + r.z1) / 2]}>
              <cylinderGeometry args={[0.15, 1.1, 4, 24, 1, true]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
            </mesh>
          );
        })}
      </group>
      {items.map((h) => {
        const r = ROOMS.find((x) => x.id === h.room);
        if (!r) return null;
        const tone = h.tone === "bad" ? "#f87171" : h.tone === "warn" ? "#fbbf24" : "#7dd3fc";
        return (
          <Html key={h.room} center position={[(r.x0 + r.x1) / 2, 4.6, (r.z0 + r.z1) / 2]} zIndexRange={[25, 0]} style={{ pointerEvents: "none" }}>
            <div className="ov-pop min-w-[140px] rounded-2xl border border-[#7dd3fc]/50 bg-[#0c4a6e]/55 px-3 py-2 text-[#e0f2fe] shadow-[0_0_30px_rgba(56,189,248,0.45)] backdrop-blur-md" style={{ animationDuration: "0.35s" }}>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7dd3fc]">{h.title}</div>
              <div className="text-xl font-extrabold tabular-nums" style={{ color: tone, textShadow: `0 0 12px ${tone}` }}>
                {h.big}
              </div>
              {h.sub && <div className="text-[11px] text-[#bae6fd]">{h.sub}</div>}
              {h.spark && <Spark v={h.spark} />}
            </div>
          </Html>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------- 11. event camera
const PIP_W = 300;
const PIP_H = 180;

/** Renders the event spot into a small texture and shows it in the bottom-left corner. */
function EventCamera() {
  const on = useOffice((s) => s.settings.eventCam !== false);
  const ev = useEventCam((s) => s.ev);
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  const fbo = useFBO(PIP_W * 2, PIP_H * 2);
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const frame = useRef(0);
  useFrame(({ gl, clock }) => {
    const e = useEventCam.getState().ev;
    if (!e || !cam.current) return;
    if (Date.now() > e.until) return useEventCam.getState().close();
    // a slow orbit round the spot, re-rendered every other frame
    if (frame.current++ % 2) return;
    const a = clock.elapsedTime * 0.25;
    cam.current.position.set(e.x + Math.sin(a) * 9, 7, e.z + Math.cos(a) * 9);
    cam.current.lookAt(e.x, 0.8, e.z);
    gl.setRenderTarget(fbo);
    gl.clear();
    gl.render(scene, cam.current);
    gl.setRenderTarget(null);
  });
  if (!on || !ev) return null;
  const x = -size.width / 2 + 16 + PIP_W / 2 + 72;
  const y = -size.height / 2 + 70 + PIP_H / 2;
  return (
    <>
      <PerspectiveCamera ref={cam} fov={45} aspect={PIP_W / PIP_H} near={0.1} far={200} />
      <Hud renderPriority={2}>
        <OrthographicCamera makeDefault position={[0, 0, 10]} zoom={1} />
        <mesh position={[x, y, 0]}>
          <planeGeometry args={[PIP_W + 6, PIP_H + 6]} />
          <meshBasicMaterial color="#38bdf8" toneMapped={false} />
        </mesh>
        <mesh position={[x, y, 1]}>
          <planeGeometry args={[PIP_W, PIP_H]} />
          <meshBasicMaterial map={fbo.texture} toneMapped={false} />
        </mesh>
      </Hud>
    </>
  );
}

/** Label and buttons for the event camera (DOM, sits on the picture). */
export function EventCamBar() {
  const ev = useEventCam((s) => s.ev);
  const on = useOffice((s) => s.settings.eventCam !== false);
  const hidden = useUI((s) => s.photo || s.tour || s.firstPerson);
  if (!ev || !on || hidden) return null;
  return (
    <div className="pointer-events-none absolute z-30" style={{ left: 16 + 72, bottom: 70, width: PIP_W }}>
      <div className="pointer-events-auto absolute inset-x-0 top-0 flex -translate-y-full items-center gap-2 pb-1.5">
        <span className="flex items-center gap-1.5 rounded-full bg-[#0f172a]/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#ef4444]" /> LIVE · {ev.label}
        </span>
        <button type="button" onClick={() => (useUI.getState().camera({ kind: "focus", x: ev.x, z: ev.z, zoom: 48 }), useEventCam.getState().close())} className="rounded-full bg-[#38bdf8] px-2.5 py-1 text-[11px] font-bold text-[#0f172a] shadow">
          Go there
        </button>
        <button type="button" onClick={() => useEventCam.getState().close()} className="ml-auto rounded-full bg-[#0f172a]/70 px-2 py-1 text-[11px] font-semibold text-white" aria-label="Close">
          ✕
        </button>
      </div>
      <div style={{ height: PIP_H }} />
    </div>
  );
}

// ---------------------------------------------------------------- 12. trophies
/** Watches the live figures and puts new milestone trophies on the shelf (with a toast). */
function TrophyKeeper() {
  const summary = useLive((s) => s.summary);
  useEffect(() => {
    if (!summary) return;
    const st = useOffice.getState();
    const have = st.settings.trophies ?? [];
    const fresh = newTrophies(
      { monthRevenue: summary.monthToDate.revenue, monthOrders: summary.monthToDate.orders, todayRevenue: summary.today.revenue, todayOrders: summary.today.orders, target: st.settings.salesTarget },
      have,
      klToday(),
    );
    if (!fresh.length) return;
    st.updateSettings({ trophies: [...have, ...fresh] });
    for (const t of fresh) useUI.getState().toast("success", `${t.icon} New trophy: ${t.title} — it's on the Hall of Fame shelf`);
    const shelf = st.furniture.find((f) => f.type === "trophy_wall");
    if (shelf) useEventCam.getState().show(shelf.x, shelf.z + 1, `New trophy: ${fresh[0].title}`);
  }, [summary]);
  return null;
}

const NO_TROPHIES: never[] = [];

/** Hall of Fame shelf: a gold cup per trophy, with a lit plaque listing them. */
export function TrophyWall({ w, night }: { w: number; night?: boolean }) {
  const trophies = useOffice((s) => s.settings.trophies) ?? NO_TROPHIES;
  const shown = trophies.slice(-8);
  const plaque = useMemo(
    () =>
      makeScreenTexture(
        (g, W, H) => {
          g.fillStyle = "#1e1b4b";
          g.fillRect(0, 0, W, H);
          g.fillStyle = "#fbbf24";
          g.font = "800 40px system-ui, sans-serif";
          g.textAlign = "center";
          g.fillText("HALL OF FAME", W / 2, 52);
          g.font = "500 22px system-ui, sans-serif";
          g.fillStyle = "#e0e7ff";
          if (!shown.length) g.fillText("Your first trophy is coming — hit a milestone!", W / 2, 100);
          shown.slice(-4).forEach((t, i) => g.fillText(`${t.icon} ${t.title} · ${t.date}`, W / 2, 96 + i * 30));
        },
        640,
        220,
      ),
    [shown.map((t) => t.id).join()], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const gold = mat("#fbbf24", { metal: 0.85, rough: 0.2, emissive: "#f59e0b", ei: night ? 0.5 : 0.15 });
  const slots = 8;
  return (
    <group>
      {/* shelf */}
      <mesh geometry={new THREE.BoxGeometry(1, 1, 1)} material={mat("#3f2a1d")} position={[0, 1.25, 0.1]} scale={[w, 0.05, 0.32]} castShadow />
      <mesh geometry={new THREE.BoxGeometry(1, 1, 1)} material={mat("#3f2a1d")} position={[0, 0.55, 0.1]} scale={[w, 0.05, 0.32]} castShadow />
      {Array.from({ length: slots }).map((_, i) => {
        const t = shown[i];
        const x = -w / 2 + 0.25 + (i % 4) * ((w - 0.5) / 3);
        const y = i < 4 ? 1.28 : 0.58;
        return t ? (
          <group key={i} position={[x, y, 0.1]}>
            <mesh material={gold} position={[0, 0.05, 0]} scale={[0.14, 0.05, 0.14]}>
              <cylinderGeometry args={[1, 1, 1, 12]} />
            </mesh>
            <mesh material={gold} position={[0, 0.14, 0]} scale={[0.03, 0.14, 0.03]}>
              <cylinderGeometry args={[1, 1, 1, 8]} />
            </mesh>
            <mesh material={gold} position={[0, 0.3, 0]} scale={[0.12, 0.14, 0.12]}>
              <cylinderGeometry args={[1, 0.5, 1, 14]} />
            </mesh>
          </group>
        ) : (
          <mesh key={i} position={[x, y + 0.05, 0.1]} scale={[0.08, 0.05, 0.08]} material={mat("#57534e")}>
            <cylinderGeometry args={[1, 1, 1, 10]} />
          </mesh>
        );
      })}
      <mesh position={[0, 2.05, 0.03]}>
        <planeGeometry args={[w, (w * 220) / 640]} />
        <meshBasicMaterial map={plaque} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** All the 3D insight pieces. */
export function Insights() {
  return (
    <group>
      <Holograms />
      <EventCamera />
      <TrophyKeeper />
    </group>
  );
}
