"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { create } from "zustand";
import { getSim } from "@/lib/office/runtime";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { ROOMS } from "@/lib/office/layout";
import { useLive } from "@/lib/integrations/client";
import { demoEcommerce } from "@/lib/data/demo";
import { shareCardHeadline, shareCardStats } from "@/lib/office/share-card";
import { composeShareCard, shareOrDownload } from "./shareCard";
import { platformWords } from "@/lib/data/setup";

/** Tour stops: where to stand, and what to say about the room. */
const STOPS: { room: string; title?: string; text: string; at?: [number, number] }[] = [
  { room: "reception", text: "Welcome! Nadia runs the front desk — visitors, deliveries and the office day.", at: [5, 22] },
  { room: "atrium", text: "The Atrium — the heart of the office: koi pond, shade trees and the stage for the morning stand-up." },
  { room: "kopitiam", text: "Kopitiam Pantry — kopi, teh tarik and the best gossip in the building." },
  { room: "marketing", text: "Marketing & Creative Studio — listings, campaigns, social media and video." },
  { room: "wgs", text: "Water Guardian Solution — Shopee & Lazada orders, stock, ads and customer service." },
  { room: "warehouse", text: "The Warehouse — stock racks, the conveyor to the packing stations, and the van that takes today's parcels." },
  { room: "artides", text: "Artides Home — cabinetry projects, quotations, materials and client follow-ups." },
  { room: "amare", text: "Amare Localization — translation, subtitles and language QA in English, Chinese and Malay." },
  { room: "game", text: "Game Room — basketball, ping-pong, foosball and arcade breaks between tasks." },
  { room: "finance", text: "Finance & Strategy — profit, payouts, pricing and business analysis." },
  { room: "it", text: "IT Lab — Ken keeps the integrations, background jobs and system health running." },
  { room: "boardroom", text: "Boardroom “Kinabalu” — team meetings, with minutes and action items." },
  { room: "ceo", title: "CEO Suite", text: "And this is where it all comes together — the CEO's office, right by your parking bay." },
];
const SPEED = 2.2;
const PAUSE = 4.5;
const EYE = 2.2; // a little above head height, so the guide sees over desks and partitions

type TourState = { index: number; total: number; title: string; text: string; walking: boolean };
export const useTour = create<TourState & { set: (p: Partial<TourState>) => void }>((set) => ({
  index: 0,
  walking: false,
  total: STOPS.length,
  title: "",
  text: "",
  set: (p) => set(p),
}));

/** Guided tour: the camera walks from the lobby through every department to the CEO Suite, pausing at each with a caption. */
export function TourRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const departments = useOffice((s) => s.departments);
  const size = useThree((s) => s.size);
  const st = useRef({ seg: 0, t: 0, pause: PAUSE, stop: 0, yaw: 0, base: 0 });
  // the whole route, as one polyline with the index where each stop starts
  const route = useMemo(() => {
    const sim = getSim();
    const pts: THREE.Vector3[] = [];
    const stopAt: number[] = [];
    const looks: { x: number; z: number }[] = [];
    let prev: { x: number; z: number } | null = null;
    for (const s of STOPS) {
      const r = ROOMS.find((x) => x.id === s.room);
      if (!r) continue;
      // what to look at: the middle of the room's furniture (desks, table, counter), else the room centre
      const inRoom = sim.layout.furniture.filter((f) => f.x > r.x0 && f.x < r.x1 && f.z > r.z0 && f.z < r.z1);
      const look = inRoom.length
        ? { x: inRoom.reduce((a, f) => a + f.x, 0) / inRoom.length, z: inRoom.reduce((a, f) => a + f.z, 0) / inRoom.length }
        : { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
      const to = s.at ? { x: s.at[0], z: s.at[1] } : look;
      let path: { x: number; z: number }[] = prev ? (sim.pathBetween(prev, to) ?? [prev, to]) : [to];
      // stop a few steps inside the doorway, so the whole room is in view
      if (!s.at && path.length > 1) {
        const back = Math.min(3.2, Math.min(r.x1 - r.x0, r.z1 - r.z0) * 0.45);
        let left = back;
        let i = path.length - 1;
        while (i > 0) {
          const seg = Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
          if (seg >= left) {
            const k = left / seg;
            const cut = { x: path[i].x + (path[i - 1].x - path[i].x) * k, z: path[i].z + (path[i - 1].z - path[i].z) * k };
            path = [...path.slice(0, i), cut];
            break;
          }
          left -= seg;
          i--;
        }
      }
      for (const q of prev ? path.slice(1) : path) pts.push(new THREE.Vector3(q.x, EYE, q.z));
      stopAt.push(pts.length - 1);
      looks.push(look);
      prev = path[path.length - 1];
    }
    return { pts, stopAt, looks };
  }, []);
  useEffect(() => {
    const a = route.pts[0];
    const l = route.looks[0];
    if (a && l) st.current.yaw = st.current.base = Math.atan2(-(l.x - a.x), -(l.z - a.z));
  }, [route]);

  useEffect(() => {
    const s = STOPS[0];
    useTour.getState().set({ index: 0, total: STOPS.length, title: titleOf(s, departments), text: textOf(s), walking: false });
    return () => useTour.getState().set({ title: "", text: "", walking: false });
  }, [departments]);

  useFrame((_, dt) => {
    const c = cam.current;
    const { pts, stopAt } = route;
    if (!c || pts.length < 2) return;
    const s = st.current;
    const d = Math.min(dt, 0.05);
    const at = pts[Math.min(s.seg, pts.length - 1)];
    if (s.pause > 0) {
      // standing at a stop: look around the room slowly
      s.pause -= d;
      c.position.lerp(at, Math.min(1, d * 4));
      // sway gently either side of the way we came in, rather than spinning into a wall
      const k = 1 - s.pause / PAUSE;
      const want = s.base + Math.sin(k * Math.PI * 2) * 0.4;
      s.yaw += (want - s.yaw) * Math.min(1, d * 2.5);
      if (s.pause <= 0) {
        if (s.stop >= STOPS.length - 1) return useUI.getState().set({ tour: false });
        s.stop++;
        const n = STOPS[s.stop];
        useTour.getState().set({ index: s.stop, title: titleOf(n, departments), text: textOf(n), walking: true });
      }
    } else {
      const a = pts[s.seg];
      const b = pts[s.seg + 1];
      if (!b) return useUI.getState().set({ tour: false });
      const len = Math.max(0.01, a.distanceTo(b));
      s.t += (SPEED * d) / len;
      if (s.t >= 1) {
        s.seg++;
        s.t = 0;
        if (stopAt[s.stop] === s.seg) {
          s.pause = PAUSE;
          // face what's interesting in the room (shortest turn from where we're heading)
          const l = route.looks[s.stop];
          const want = l ? Math.atan2(-(l.x - b.x), -(l.z - b.z)) : s.yaw;
          s.base = s.yaw + Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
          useTour.getState().set({ walking: false });
        }
      }
      const p = a.clone().lerp(b, Math.min(1, s.t));
      c.position.lerp(p, Math.min(1, d * 6));
      const want = Math.atan2(-(b.x - a.x), -(b.z - a.z));
      let diff = want - s.yaw;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      s.yaw += diff * Math.min(1, d * 3);
    }
    c.rotation.set(-0.2, s.yaw, 0, "YXZ");
  });
  void size;
  return <PerspectiveCamera ref={cam} makeDefault fov={70} near={0.05} far={400} position={route.pts[0]?.toArray() ?? [4.5, EYE, 22]} />;
}

/** A business room's line from the owner's setup answers (offices set up before the wizard keep the original words). */
function textOf(s: (typeof STOPS)[number]) {
  const p = useOffice.getState().settings.profile;
  if (!p) return s.text;
  if (s.room === "wgs") return `${p.shop.name} — ${platformWords(p.shop.platforms)} orders, stock, ads and customer service.`;
  if (s.room === "artides") return p.projects ? `${p.projects.name} — ${p.projects.does || "projects, quotations and client follow-ups"}.` : "A spare room, ready for your next business.";
  if (s.room === "amare") return p.services ? `${p.services.name} — ${p.services.does || "client jobs, deadlines and invoices"}.` : "Another spare room, waiting for its team.";
  return s.text;
}

function titleOf(s: (typeof STOPS)[number], departments: { id: string; name: string }[]) {
  if (s.title) return s.title;
  const r = ROOMS.find((x) => x.id === s.room);
  const d = departments.find((x) => x.id === r?.departmentId) as { name: string; active?: boolean } | undefined;
  return d ? (d.active === false ? "Spare room" : d.name) : (r?.name ?? "");
}

/** Caption and controls shown during the tour. */
export function TourCaption() {
  const on = useUI((s) => s.tour);
  const { index, total, title, text, walking } = useTour();
  if (!on || !title) return null;
  if (walking)
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-20 z-30 flex justify-center px-4">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-slate-950/70 px-4 py-2 text-sm text-white shadow-xl backdrop-blur">
          <span className="text-[#cbd5e1]">Heading to</span>
          <b>{title}</b>
          <button type="button" onClick={() => useUI.getState().set({ tour: false })} className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold hover:bg-white/20">
            End (Esc)
          </button>
        </div>
      </div>
    );
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-20 z-30 flex justify-center px-4">
      <div key={index} className="ov-rise pointer-events-auto max-w-xl rounded-2xl bg-slate-950/75 px-5 py-3 text-center text-white shadow-2xl backdrop-blur">
        <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7dd3fc]">
          Stop {index + 1} of {total}
        </div>
        <div className="mt-0.5 text-lg font-bold">{title}</div>
        <div className="text-sm text-[#e2e8f0]">{text}</div>
        <button type="button" onClick={() => useUI.getState().set({ tour: false })} className="mt-2 rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold hover:bg-white/20">
          End tour (Esc)
        </button>
      </div>
    </div>
  );
}

/** Saves a picture of the 3D view when `snap` changes (renders once more so the frame is there to copy). */
export function Snapshot() {
  const { gl, scene, camera } = useThree();
  const snap = useUI((s) => s.snap);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    gl.render(scene, camera);
    const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date()).replace(/[^0-9]/g, "");
    if (useUI.getState().snapCard) {
      useUI.getState().set({ snapCard: false });
      // copy the frame now (the next frame may clear it), then build the card
      const copy = document.createElement("canvas");
      copy.width = gl.domElement.width;
      copy.height = gl.domElement.height;
      copy.getContext("2d")?.drawImage(gl.domElement, 0, 0);
      const sum = useLive.getState().summary;
      const st = useOffice.getState().settings;
      const e = !sum && st.demoMode ? demoEcommerce() : null;
      const facts = {
        salesToday: sum?.today.revenue ?? (e ? e.today.shopee + e.today.lazada : null),
        ordersToday: sum?.today.orders ?? null,
        mtd: sum?.monthToDate.revenue ?? e?.mtd ?? null,
        target: st.salesTarget ?? null,
        private: st.shareCardPrivate ?? false,
      };
      const date = new Intl.DateTimeFormat("en-MY", { timeZone: "Asia/Kuala_Lumpur", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
      void composeShareCard(copy, shareCardHeadline(facts), shareCardStats(facts), date).then(async (blob) => {
        if (!blob) return useUI.getState().toast("error", "Couldn't make the share card in this browser.");
        const how = await shareOrDownload(blob, `officeverse-card-${stamp}.png`);
        useUI.getState().toast("success", how === "shared" ? "🖼️ Share card sent" : "🖼️ Share card saved to your downloads");
      });
      return;
    }
    const url = gl.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `officeverse-${stamp}.png`;
    a.click();
    useUI.getState().toast("success", "📸 Picture saved to your downloads");
  }, [snap]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Photo mode bar: everything else is hidden. */
export function PhotoBar() {
  const on = useUI((s) => s.photo);
  if (!on) return null;
  return (
    <div className="absolute right-3 top-3 z-50 flex items-center gap-2 rounded-2xl bg-slate-950/70 p-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur">
      <span className="px-2">📸 Photo mode</span>
      <button type="button" onClick={() => useUI.getState().set({ snap: useUI.getState().snap + 1 })} className="rounded-xl bg-white px-3 py-1.5 text-[#0f172a] hover:bg-[#f1f5f9]">
        Save picture
      </button>
      <button type="button" onClick={() => useUI.getState().set({ snapCard: true, snap: useUI.getState().snap + 1 })} className="rounded-xl bg-[#0ea5e9] px-3 py-1.5 text-white hover:bg-[#0284c7]">
        Share card
      </button>
      <button type="button" onClick={() => useUI.getState().set({ photo: false })} className="rounded-xl bg-white/10 px-3 py-1.5 hover:bg-white/20">
        Done (P)
      </button>
    </div>
  );
}
