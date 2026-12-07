"use client";

// Campus extras: rooms glow with their live status, new clients walk in, the weather shows
// (puddles, umbrellas, pond ripples, a rainbow after rain), and fireworks on big sale days.

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useLive } from "@/lib/integrations/client";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { ROOMS } from "@/lib/office/layout";
import { getSim } from "@/lib/office/runtime";
import { useWeather } from "@/lib/office/weather";
import { roomStatus, type Glow } from "@/lib/office/room-status";
import { artidesSummary, amareSummary } from "@/lib/data/business";
import { eventsOfYear } from "@/lib/marketing/calendar";
import { useLowStock } from "@/components/hud/NeedsYou";
import { useEventCam } from "@/lib/office/eventcam";
import { mat } from "./materials";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);
const RING = new THREE.RingGeometry(0.85, 1, 32);
const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());

// ---------------------------------------------------------------- 1. room status glow
const GLOW_COLOR: Record<Glow, string> = { red: "#ef4444", amber: "#f59e0b", green: "#10b981" };

function RoomGlow() {
  const on = useOffice((s) => s.settings.roomGlow !== false);
  const summary = useLive((s) => s.summary);
  const approvals = useOffice((s) => s.approvals.filter((a) => a.status === "pending").length);
  const artides = useOffice((s) => s.settings.artides);
  const amare = useOffice((s) => s.settings.amare);
  const lowStock = useLowStock();
  const status = useMemo(() => {
    const today = klToday();
    const as = artides && (artides.projects.length || artides.quotes.length) ? artidesSummary(artides, today) : null;
    const ms = amare && amare.jobs.length ? amareSummary(amare, today) : null;
    const profit = summary?.profit?.total;
    return roomStatus({
      pack: summary ? { toProcess: summary.toPack.readyToShip, urgent: summary.toPack.urgent } : null,
      lowStock,
      approvals,
      margin: profit && profit.costCoverage >= 0.5 ? profit.margin : null,
      adsBalance: summary?.ads.shopee?.balance ?? null,
      artides: as ? { overdue: as.overdueMilestones, followUps: as.followUpsDue.length } : null,
      amare: ms ? { overdue: ms.overdue.length, dueSoon: ms.dueThisWeek + ms.qaPending } : null,
    });
  }, [summary, approvals, artides, amare, lowStock]);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.current.forEach((m) => {
      if (!m) return;
      const red = m.userData.glow === "red";
      m.opacity = red ? 0.16 + (Math.sin(t * 3) + 1) * 0.08 : m.userData.glow === "amber" ? 0.14 : 0.08;
    });
  });
  if (!on) return null;
  const rooms = ROOMS.filter((r) => status[r.id]);
  mats.current = [];
  return (
    <group>
      {rooms.map((r, i) => {
        const g = status[r.id];
        const w = r.x1 - r.x0;
        const d = r.z1 - r.z0;
        const cx = (r.x0 + r.x1) / 2;
        const cz = (r.z0 + r.z1) / 2;
        const color = GLOW_COLOR[g];
        return (
          <group key={r.id} position={[cx, 0.03, cz]}>
            <mesh geometry={PLANE} rotation={[-Math.PI / 2, 0, 0]} scale={[w - 0.3, d - 0.3, 1]} renderOrder={1}>
              <meshBasicMaterial
                ref={(m) => {
                  if (m) {
                    m.userData.glow = g;
                    mats.current[i] = m;
                  }
                }}
                color={color}
                transparent
                opacity={0.1}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {/* a bright edge strip round the floor */}
            {[
              [0, -d / 2 + 0.2, w - 0.4, 0.08],
              [0, d / 2 - 0.2, w - 0.4, 0.08],
              [-w / 2 + 0.2, 0, 0.08, d - 0.4],
              [w / 2 - 0.2, 0, 0.08, d - 0.4],
            ].map(([x, z, sx, sz], k) => (
              <mesh key={k} geometry={PLANE} position={[x, 0.005, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[sx, sz, 1]}>
                <meshBasicMaterial color={color} transparent opacity={0.75} toneMapped={false} depthWrite={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// ---------------------------------------------------------------- 4. visitors
type Visitor = { id: number; room: string; label: string; path: { x: number; z: number }[]; i: number; x: number; z: number; wait: number; leaving: boolean; color: string };
const GATE = { x: 5, z: 29.6 };
const DOOR_IN = { x: 5, z: 24.3 };

function roomSpot(roomId: string) {
  const r = ROOMS.find((x) => x.id === roomId);
  if (!r) return null;
  return { x: (r.x0 + r.x1) / 2 + 1.2, z: r.z1 - 1.6 };
}

function Visitors() {
  const [list, setList] = useState<Visitor[]>([]);
  const ref = useRef<Visitor[]>([]);
  ref.current = list;
  const groups = useRef<Map<number, THREE.Group>>(new Map());
  const nextId = useRef(1);

  const arrive = (room: string, label: string) => {
    const sim = getSim();
    const spot = roomSpot(room);
    if (!spot) return;
    const inside = sim.pathBetween(DOOR_IN, spot) ?? [DOOR_IN, spot];
    const v: Visitor = { id: nextId.current++, room, label, path: [GATE, DOOR_IN, ...inside.slice(1)], i: 1, x: GATE.x, z: GATE.z, wait: 22, leaving: false, color: ["#be185d", "#0f766e", "#7c3aed", "#b45309"][Math.floor(Math.random() * 4)] };
    setList((l) => [...l.slice(-3), v]);
    useEventCam.getState().show(5, 22, label, 10000);
  };

  // a new quotation / project (Artides) or job (Amare) → a client walks in
  useEffect(() => {
    const count = () => {
      const st = useOffice.getState().settings;
      return { art: (st.artides?.projects.length ?? 0) + (st.artides?.quotes.length ?? 0), ama: st.amare?.jobs.length ?? 0 };
    };
    let prev = count();
    const off = useOffice.subscribe(() => {
      const c = count();
      if (c.art > prev.art) arrive("artides", "New Artides client");
      if (c.ama > prev.ama) arrive("amare", "New Amare client");
      prev = c;
    });
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as Record<string, unknown>).__ovVisitor = (room = "artides") => arrive(room, room === "amare" ? "New Amare client" : "New Artides client");
    return off;
  }, []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    let done = false;
    for (const v of ref.current) {
      if (v.i < v.path.length) {
        const p = v.path[v.i];
        const dx = p.x - v.x;
        const dz = p.z - v.z;
        const len = Math.hypot(dx, dz);
        const step = d * 1.3;
        if (len <= step) {
          v.x = p.x;
          v.z = p.z;
          v.i++;
        } else {
          v.x += (dx / len) * step;
          v.z += (dz / len) * step;
        }
        const g = groups.current.get(v.id);
        if (g) {
          g.position.set(v.x, Math.abs(Math.sin(performance.now() / 120)) * 0.03, v.z);
          if (len > 0.01) g.rotation.y = Math.atan2(dx, dz);
        }
      } else if (!v.leaving) {
        v.wait -= d;
        if (v.wait <= 0) {
          v.leaving = true;
          v.path = [...v.path].reverse();
          v.i = 1;
        }
      } else done = true;
    }
    if (done) setList((l) => l.filter((v) => !(v.leaving && v.i >= v.path.length)));
  });

  return (
    <group>
      {list.map((v) => (
        <group
          key={v.id}
          ref={(g) => {
            if (g) groups.current.set(v.id, g);
            else groups.current.delete(v.id);
          }}
          position={[v.x, 0, v.z]}
        >
          <mesh geometry={BOX} material={mat("#1f2937")} position={[-0.09, 0.4, 0]} scale={[0.12, 0.8, 0.14]} castShadow />
          <mesh geometry={BOX} material={mat("#1f2937")} position={[0.09, 0.4, 0]} scale={[0.12, 0.8, 0.14]} castShadow />
          <mesh geometry={BOX} material={mat(v.color)} position={[0, 1.12, 0]} scale={[0.42, 0.62, 0.24]} castShadow />
          <mesh position={[0, 1.62, 0]} castShadow>
            <sphereGeometry args={[0.17, 12, 10]} />
            <meshStandardMaterial color="#c68642" />
          </mesh>
          <mesh geometry={BOX} material={mat("#78350f")} position={[0.3, 0.62, 0]} scale={[0.1, 0.3, 0.38]} castShadow />
          <Html center position={[0, 2.1, 0]} style={{ pointerEvents: "none" }} zIndexRange={[15, 0]}>
            <div className="whitespace-nowrap rounded-full bg-[#7c3aed] px-2 py-0.5 text-[11px] font-semibold text-white shadow-lg">👋 {v.label}</div>
          </Html>
        </group>
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- 5. weather
const PUDDLES: [number, number, number, number][] = [
  [6, 27.2, 1.6, 0.9],
  [14, 26.6, 1.2, 0.7],
  [27.5, 26.9, 1.8, 1.0],
  [38, 27.8, 1.3, 0.8],
  [17.5, 11.8, 1.2, 0.7],
  [32.5, 14.6, 1.5, 0.8],
  [24, 16.3, 1.1, 0.6],
];

function WeatherFx() {
  const w = useWeather((s) => s.w);
  const raining = !!w?.raining;
  const [rainbowUntil, setRainbowUntil] = useState(0);
  const was = useRef(raining);
  useEffect(() => {
    if (was.current && !raining) setRainbowUntil(Date.now() + 20 * 60_000);
    was.current = raining;
  }, [raining]);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as Record<string, unknown>).__ovRainbow = () => setRainbowUntil(Date.now() + 20 * 60_000);
  }, []);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!rainbowUntil) return;
    const t = setTimeout(() => tick((n) => n + 1), Math.max(0, rainbowUntil - Date.now()) + 100);
    return () => clearTimeout(t);
  }, [rainbowUntil]);
  const ripples = useRef<THREE.Group>(null);
  const pond = useOffice((s) => s.furniture.find((f) => f.type === "koi_pond"));
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    ripples.current?.children.forEach((r, i) => {
      const k = (t * 0.7 + i * 0.37) % 1;
      r.scale.setScalar(0.1 + k * 0.45);
      ((r as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7;
    });
  });
  const rainbow = Date.now() < rainbowUntil && !raining;
  return (
    <group>
      {raining && (
        <>
          {PUDDLES.map(([x, z, sx, sz], i) => (
            <mesh key={i} position={[x, 0.016, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[sx, sz, 1]}>
              <circleGeometry args={[0.5, 24]} />
              <meshStandardMaterial color="#64748b" roughness={0.02} metalness={0.6} transparent opacity={0.65} />
            </mesh>
          ))}
          {/* open umbrellas drying under the porch */}
          {[3.6, 6.4].map((x, i) => (
            <group key={i} position={[x, 0, 26.4]} rotation={[0.5, i ? 0.6 : -0.6, 0.3]}>
              <mesh position={[0, 0.55, 0]}>
                <coneGeometry args={[0.55, 0.28, 8, 1, true]} />
                <meshStandardMaterial color={i ? "#2563eb" : "#e11d48"} side={THREE.DoubleSide} roughness={0.6} />
              </mesh>
              <mesh geometry={BOX} material={mat("#1f2937")} position={[0, 0.3, 0]} scale={[0.02, 0.6, 0.02]} />
            </group>
          ))}
          {pond && (
            <group ref={ripples} position={[pond.x, 0.37, pond.z]}>
              {Array.from({ length: 10 }).map((_, i) => (
                <mesh key={i} geometry={RING} position={[Math.sin(i * 2.4) * 1.9, 0, Math.cos(i * 1.7) * 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
                  <meshBasicMaterial color="#e0f2fe" transparent opacity={0.6} depthWrite={false} />
                </mesh>
              ))}
            </group>
          )}
        </>
      )}
      {rainbow && (
        <group position={[26, -7, -9]} rotation={[0, 0, 0]}>
          {["#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#6366f1", "#a855f7"].map((c, i) => (
            <mesh key={c}>
              <torusGeometry args={[17 - i * 0.55, 0.28, 6, 64, Math.PI]} />
              <meshBasicMaterial color={c} transparent opacity={0.45} toneMapped={false} depthWrite={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

// ---------------------------------------------------------------- 7. fireworks on big sale days
function isSaleDay(today = klToday()) {
  const y = Number(today.slice(0, 4));
  return eventsOfYear(y).some((e) => e.date === today && (e.kind === "mega" || e.kind === "double"));
}

function Fireworks({ night }: { night: boolean }) {
  const forced = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("fireworks");
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => {
      const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kuala_Lumpur", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
      setOn(forced || (isSaleDay() && (night || h >= 19 || h < 1)));
    };
    check();
    const t = setInterval(check, 60_000);
    return () => clearInterval(t);
  }, [night, forced]);
  const pts = useRef<THREE.InstancedMesh>(null);
  const N = 5;
  const P = 36;
  const bursts = useMemo(() => Array.from({ length: N }, (_, i) => ({ x: 16 + i * 4.5, z: 10 + (i % 2) * 4, h: 11 + (i % 3) * 2, period: 2.6 + i * 0.37, off: i * 0.83, color: new THREE.Color(["#f43f5e", "#facc15", "#38bdf8", "#a855f7", "#34d399"][i]) })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = pts.current;
    if (!m) return;
    for (let b = 0; b < N; b++) for (let k = 0; k < P; k++) m.setColorAt(b * P + k, bursts[b].color);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [bursts, on]);
  useFrame(({ clock }) => {
    const m = pts.current;
    if (!m) return;
    const t = clock.elapsedTime;
    bursts.forEach((b, bi) => {
      const k = ((t + b.off) % b.period) / b.period; // 0..1
      for (let j = 0; j < P; j++) {
        const a = (j / P) * Math.PI * 2;
        const e = ((j * 7) % P) / P - 0.5;
        if (k < 0.3) {
          // rising shell
          dummy.position.set(b.x, 1 + (k / 0.3) * b.h, b.z);
          dummy.scale.setScalar(j === 0 ? 0.25 : 0.0001);
        } else {
          const r = (k - 0.3) * 9;
          dummy.position.set(b.x + Math.cos(a) * r * Math.cos(e), b.h + Math.sin(e) * r - (k - 0.3) * (k - 0.3) * 6, b.z + Math.sin(a) * r * Math.cos(e));
          dummy.scale.setScalar(0.32 * (1 - (k - 0.3) / 0.7));
        }
        dummy.updateMatrix();
        m.setMatrixAt(bi * P + j, dummy.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });
  if (!on) return null;
  return (
    <instancedMesh ref={pts} args={[undefined, undefined, N * P]} frustumCulled={false}>
      <sphereGeometry args={[1, 6, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** All campus extras (only on the Atrium Campus plan). */
export function CampusExtras({ night }: { night: boolean }) {
  const hasCampus = useOffice((s) => s.furniture.some((f) => f.type === "conveyor"));
  const photo = useUI((s) => s.photo);
  if (!hasCampus) return null;
  return (
    <group>
      {!photo && <RoomGlow />}
      <Visitors />
      <WeatherFx />
      <Fireworks night={night} />
    </group>
  );
}
