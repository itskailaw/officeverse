"use client";

// Zoom all the way out and the office becomes a map: courier hubs around town, parcel arcs flying
// out from the warehouse dock, and big map labels. Hidden at normal zoom.

import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { create } from "zustand";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useLive } from "@/lib/integrations/client";
import { useOffice } from "@/lib/store/office-store";
import { OFFICE_D, OFFICE_W } from "@/lib/office/layout";
import { demoEcommerce } from "@/lib/data/demo";
import { amareSummary, artidesSummary } from "@/lib/data/business";
import { arcPoint, cityHubs, dotsFor } from "@/lib/office/city-map";

/** Below this orthographic zoom the map appears. */
export const MAP_ZOOM = 9;

const DOCK = { x: 35.6, z: -1 };
const SPH = new THREE.SphereGeometry(0.6, 10, 8);

/** true while the zoomed-out map is showing (labels and name tags hide) */
export const useCityMap = create<{ on: boolean }>(() => ({ on: false }));

export function CityMap() {
  const [on, setOn] = useState(false);
  const group = useRef<THREE.Group>(null);
  const dots = useRef<THREE.Group>(null);
  const summary = useLive((s) => s.summary);
  const demo = useOffice((s) => s.settings.demoMode);
  const artides = useOffice((s) => s.settings.artides);
  const amare = useOffice((s) => s.settings.amare);
  const hubs = useMemo(() => cityHubs(OFFICE_W / 2, OFFICE_D / 2), []);
  const counts = useMemo<Record<string, number>>(() => {
    const e = !summary && demo ? demoEcommerce() : null;
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
    return {
      spx: summary?.byPlatform?.shopee?.today.orders ?? (e ? e.parcels.shopee : 0),
      lex: summary?.byPlatform?.lazada?.today.orders ?? (e ? e.parcels.lazada : 0),
      artides: artides && artides.projects.length ? artidesSummary(artides, today).activeProjects : 0,
      amare: amare && amare.jobs.length ? amareSummary(amare, today).jobsInProgress : 0,
    };
  }, [summary, demo, artides, amare]);
  const routes = useMemo(() => hubs.flatMap((h) => Array.from({ length: dotsFor(counts[h.id] ?? 0) }, (_, k) => ({ h, phase: k / Math.max(1, dotsFor(counts[h.id] ?? 0)) }))), [hubs, counts]);
  const lines = useMemo(
    () =>
      hubs.map((h) => {
        const pts = Array.from({ length: 33 }, (_, i) => new THREE.Vector3(...arcPoint(DOCK, h, i / 32, 14)));
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: h.color, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0.8 }));
        line.computeLineDistances();
        return line;
      }),
    [hubs],
  );
  useFrame(({ camera, clock }) => {
    const want = (camera as THREE.OrthographicCamera).isOrthographicCamera && camera.zoom < MAP_ZOOM;
    if (want !== on) {
      setOn(want);
      useCityMap.setState({ on: want });
    }
    if (!want || !dots.current) return;
    const t = clock.elapsedTime * 0.12;
    dots.current.children.forEach((d, i) => {
      const r = routes[i];
      if (!r) return;
      const k = (t + r.phase) % 1;
      d.position.set(...arcPoint(DOCK, r.h, k, 14));
    });
  });
  return (
    <group ref={group} visible={on}>
      {on &&
        hubs.map((h, i) => (
          <group key={h.id}>
            <primitive object={lines[i]} />
            <mesh position={[h.x, 0.3, h.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[4, 32]} />
              <meshBasicMaterial color={h.color} transparent opacity={0.35} />
            </mesh>
            <mesh position={[h.x, 3, h.z]}>
              <cylinderGeometry args={[0.6, 0.15, 6, 12]} />
              <meshStandardMaterial color={h.color} emissive={h.color} emissiveIntensity={0.4} />
            </mesh>
            <Html center position={[h.x, 9, h.z]} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
              <div className="whitespace-nowrap rounded-xl bg-[#0f172a]/85 px-3 py-1.5 text-center text-white shadow-xl">
                <div className="text-[13px] font-bold">
                  {h.emoji} {h.label}
                </div>
                <div className="text-[11px] text-[#cbd5e1]">{counts[h.id] ? `${counts[h.id]} ${h.id === "artides" ? "active projects" : h.id === "amare" ? "jobs in progress" : "orders today"}` : "quiet today"}</div>
              </div>
            </Html>
          </group>
        ))}
      <group ref={dots}>
        {on &&
          routes.map((r, i) => (
            <mesh key={i} geometry={SPH}>
              <meshBasicMaterial color={r.h.color} toneMapped={false} />
            </mesh>
          ))}
      </group>
      {on && (
        <Html center position={[OFFICE_W / 2, 14, OFFICE_D / 2]} zIndexRange={[21, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-2xl bg-gradient-to-r from-[#0ea5e9] to-[#6366f1] px-4 py-2 text-center text-white shadow-2xl">
            <div className="text-[15px] font-extrabold">📍 OfficeVerse HQ</div>
            <div className="text-[11px] text-white/85">You are here · zoom in to go back inside</div>
          </div>
        </Html>
      )}
    </group>
  );
}
