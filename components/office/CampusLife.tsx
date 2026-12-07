"use client";

// Campus life: the warehouse van's delivery run, the forklift, the office cat,
// and birds / butterflies by day and fireflies at night.

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useLive } from "@/lib/integrations/client";
import { useVanTrip } from "@/lib/office/van";
import { getSim } from "@/lib/office/runtime";
import { fpView } from "@/lib/office/fp-input";
import { CEO_ID } from "@/lib/data/seed";
import { ROOMS } from "@/lib/office/layout";
import { useOffice } from "@/lib/store/office-store";
import { mat } from "./materials";
import { Html } from "@react-three/drei";
import { VanBody } from "./Campus";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
const PLANE = new THREE.PlaneGeometry(1, 1);
type V2 = [number, number];

// ---------------------------------------------------------------- van delivery run
/** Out through the loading-bay door, round the car park and away down the road (and back). */
const VAN_ROUTE: V2[] = [
  [35.6, 3.5],
  [35.6, -4.5],
  [61.5, -4.5],
  [61.5, 37.25],
  [140, 37.25],
];
const VAN_SPEED = 6; // m/s
const AWAY_MS = 45_000;

function along(route: V2[], dist: number) {
  for (let i = 0; i < route.length - 1; i++) {
    const [ax, az] = route[i];
    const [bx, bz] = route[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    if (dist <= len) {
      const t = dist / len;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, rot: Math.atan2(bx - ax, bz - az) };
    }
    dist -= len;
  }
  const [x, z] = route[route.length - 1];
  const [px, pz] = route[route.length - 2];
  return { x, z, rot: Math.atan2(x - px, z - pz) };
}
const routeLen = (r: V2[]) => r.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0);

function VanRun() {
  const g = useRef<THREE.Group>(null);
  const phase = useVanTrip((v) => v.phase);
  const total = useMemo(() => routeLen(VAN_ROUTE), []);
  const back = useMemo(() => [...VAN_ROUTE].reverse(), []);

  // parcels picked up (To ship drops) → the van heads out
  useEffect(() => {
    let prev = useLive.getState().summary?.toPack.processed;
    const off = useLive.subscribe((s) => {
      const now = s.summary?.toPack.processed;
      if (prev != null && now != null && now < prev) useVanTrip.getState().depart();
      prev = now;
    });
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as Record<string, unknown>).__ovVan = () => useVanTrip.getState().depart();
    return off;
  }, []);

  useFrame(() => {
    const v = useVanTrip.getState();
    const grp = g.current;
    if (!grp || v.phase === "parked") return;
    const t = (Date.now() - v.at) / 1000;
    if (v.phase === "out") {
      // pull away gently, then cruise
      const d = t < 2 ? 0.5 * (VAN_SPEED / 2) * t * t : VAN_SPEED * (t - 1);
      if (d > 9 && v.doorOpen) v.set({ doorOpen: false });
      if (d >= total) {
        grp.visible = false;
        if (Date.now() - v.at > (total / VAN_SPEED + 1) * 1000 + AWAY_MS) v.set({ phase: "back", at: Date.now() });
        return;
      }
      const p = along(VAN_ROUTE, d);
      grp.visible = true;
      grp.position.set(p.x, 0, p.z);
      grp.rotation.y = p.rot;
    } else {
      const d = VAN_SPEED * t;
      if (d > total - 12 && !v.doorOpen) v.set({ doorOpen: true });
      if (d >= total) {
        grp.visible = false;
        v.set({ phase: "parked", doorOpen: false });
        return;
      }
      // reverse in through the door for the last stretch (the van parks nose-out)
      const p = along(back, d);
      const reversing = d > total - 8.5;
      grp.visible = true;
      grp.position.set(p.x, 0, p.z);
      grp.rotation.y = reversing ? p.rot + Math.PI : p.rot;
    }
  });
  if (phase === "parked") return null;
  return (
    <group ref={g} visible={false}>
      <VanBody />
    </group>
  );
}

// ---------------------------------------------------------------- forklift
/** Shuttles cartons along the warehouse aisle between the racks and the conveyor. */
function Forklift() {
  const g = useRef<THREE.Group>(null);
  const forks = useRef<THREE.Group>(null);
  const carton = useRef<THREE.Mesh>(null);
  const st = useRef({ x: 30.6, target: 23.8, wait: 0, load: false });
  const stops = [23.8, 26, 28.9];
  useFrame((_, dt) => {
    const s = st.current;
    const d = Math.min(dt, 0.05);
    const busy = (useLive.getState().summary?.toPack.total ?? 5) > 0;
    if (s.wait > 0) {
      s.wait -= d;
      // forks go up to the rack, then down
      const k = Math.sin(Math.max(0, Math.min(1, 1 - s.wait / 3)) * Math.PI);
      if (forks.current) forks.current.position.y = 0.12 + k * 1.1;
      if (s.wait <= 0) {
        s.load = !s.load;
        s.target = s.load ? 30.9 : stops[Math.floor(Math.random() * stops.length)];
      }
    } else if (busy) {
      const dir = Math.sign(s.target - s.x);
      s.x += dir * Math.min(Math.abs(s.target - s.x), d * 1.3);
      if (g.current) g.current.rotation.y = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
      if (Math.abs(s.target - s.x) < 0.01) s.wait = 3;
    }
    if (g.current) g.current.position.set(s.x, 0, 2.25);
    if (carton.current) carton.current.visible = s.load;
  });
  const yellow = mat("#f59e0b", { rough: 0.5 });
  const dark = mat("#1f2937");
  return (
    <group ref={g}>
      <mesh geometry={BOX} material={yellow} position={[0, 0.45, -0.1]} scale={[0.8, 0.5, 1.1]} castShadow />
      <mesh geometry={BOX} material={dark} position={[0, 0.85, -0.35]} scale={[0.6, 0.3, 0.5]} castShadow />
      {/* overhead guard */}
      {[-0.32, 0.32].map((x, i) => (
        <mesh key={i} geometry={BOX} material={dark} position={[x, 1.25, -0.1]} scale={[0.05, 1.0, 0.05]} />
      ))}
      <mesh geometry={BOX} material={dark} position={[0, 1.76, -0.1]} scale={[0.7, 0.05, 0.8]} />
      {/* mast + forks at the front (+z) */}
      <mesh geometry={BOX} material={dark} position={[0, 1.05, 0.5]} scale={[0.55, 1.9, 0.06]} />
      <group ref={forks} position={[0, 0.12, 0.6]}>
        {[-0.16, 0.16].map((x, i) => (
          <mesh key={i} geometry={BOX} material={mat("#94a3b8", { metal: 0.6 })} position={[x, 0, 0.35]} scale={[0.08, 0.04, 0.75]} />
        ))}
        <mesh ref={carton} geometry={BOX} material={mat("#c08a4a")} position={[0, 0.25, 0.38]} scale={[0.5, 0.42, 0.5]} castShadow />
      </group>
      {[
        [-0.38, 0.3],
        [0.38, 0.3],
        [-0.38, -0.45],
        [0.38, -0.45],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={CYL} material={mat("#111827")} position={[x, 0.17, z]} rotation={[0, 0, Math.PI / 2]} scale={[0.34, 0.14, 0.34]} />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- office pet
const PET_ROOMS = ["atrium", "reception", "kopitiam", "game"];
const PET_LOOK = {
  cat: { fur: "#ea8a2e", belly: "#fde7c8", speed: 0.7, ear: "pointy" as const, body: [0.2, 0.17, 0.42] as const, hop: false },
  dog: { fur: "#a16207", belly: "#fef3c7", speed: 0.95, ear: "floppy" as const, body: [0.26, 0.22, 0.55] as const, hop: false },
  rabbit: { fur: "#f5f5f4", belly: "#fafaf9", speed: 0.6, ear: "long" as const, body: [0.2, 0.18, 0.3] as const, hop: true },
};

/** The office pet: wanders the shared spaces, naps, curls up by your desk, and follows you in walk mode. */
function OfficePet() {
  const pet = useOffice((s) => s.settings.pet);
  const kind = pet?.kind ?? "cat";
  const name = pet?.name?.trim() || (kind === "dog" ? "Lucky" : kind === "rabbit" ? "Mochi" : "Oyen");
  const g = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Mesh>(null);
  const st = useRef({ x: 26, z: 16.4, path: [] as { x: number; z: number }[], i: 0, nap: 4, heading: 0, napping: false });
  useFrame(({ clock }, dt) => {
    if (kind === "none") return;
    const look = PET_LOOK[kind];
    const s = st.current;
    const d = Math.min(dt, 0.05);
    const t = clock.elapsedTime;
    const sim = getSim();
    const me = sim.agents.get(CEO_ID);
    const follow = fpView.on && me && Math.hypot(me.x - s.x, me.z - s.z) < 7;
    if (follow && me && Math.hypot(me.x - s.x, me.z - s.z) > 1.3 && (!s.path.length || s.i >= s.path.length || Math.random() < 0.02)) {
      s.path = sim.pathBetween({ x: s.x, z: s.z }, { x: me.x, z: me.z }) ?? [];
      s.i = 1;
      s.napping = false;
      s.nap = 0;
    }
    if (s.i < s.path.length) {
      const p = s.path[s.i];
      const dx = p.x - s.x;
      const dz = p.z - s.z;
      const len = Math.hypot(dx, dz);
      const step = d * (follow ? look.speed * 2 : look.speed);
      if (follow && me && Math.hypot(me.x - s.x, me.z - s.z) < 1.2) s.path = [];
      else if (len <= step) {
        s.x = p.x;
        s.z = p.z;
        s.i++;
      } else {
        s.x += (dx / len) * step;
        s.z += (dz / len) * step;
        s.heading = Math.atan2(dx, dz);
      }
      if (s.i >= s.path.length) s.nap = 8 + Math.random() * 25;
      s.napping = false;
    } else if (s.nap > 0) {
      s.nap -= d;
      s.napping = !follow && s.nap > 5;
    } else {
      // somewhere new: often your desk while you're in the CEO suite, otherwise a shared room
      const desk = sim.layout.furniture.find((f) => f.type === "exec_desk");
      const ceoHome = me && !fpView.on && Math.hypot(me.x - (desk?.x ?? 0), me.z - (desk?.z ?? 0)) < 3;
      let tx: number;
      let tz: number;
      if (desk && ceoHome && Math.random() < 0.4) {
        tx = desk.x - 1.9;
        tz = desk.z - 0.9;
      } else {
        const room = ROOMS.find((r) => r.id === PET_ROOMS[Math.floor(Math.random() * PET_ROOMS.length)]) ?? ROOMS[0];
        tx = room.x0 + 1 + Math.random() * (room.x1 - room.x0 - 2);
        tz = room.z0 + 1 + Math.random() * (room.z1 - room.z0 - 2);
      }
      s.path = sim.pathBetween({ x: s.x, z: s.z }, { x: tx, z: tz }) ?? [];
      s.i = 1;
      s.nap = 2;
    }
    const walking = s.i < s.path.length;
    if (g.current) {
      g.current.position.set(s.x, 0, s.z);
      g.current.rotation.y = s.heading;
    }
    if (body.current) {
      body.current.position.y = s.napping ? -0.08 : walking ? (look.hop ? Math.abs(Math.sin(t * 6)) * 0.12 : Math.abs(Math.sin(t * 9)) * 0.025) : 0;
      body.current.scale.set(1, s.napping ? 0.7 : 1, s.napping ? 0.85 : 1);
    }
    if (tail.current) tail.current.rotation.z = Math.sin(t * (walking ? (kind === "dog" ? 14 : 6) : 1.5)) * 0.4;
  });
  if (kind === "none") return null;
  const look = PET_LOOK[kind];
  const fur = mat(look.fur, { rough: 0.9 });
  const pale = mat(look.belly, { rough: 0.9 });
  const [bw, bh, bl] = look.body;
  const headZ = bl / 2 + 0.03;
  return (
    <group ref={g}>
      <group ref={body}>
        <mesh geometry={BOX} material={fur} position={[0, 0.2, 0]} scale={[bw, bh, bl]} castShadow />
        <mesh geometry={BOX} material={pale} position={[0, 0.15, 0.04]} scale={[bw * 0.8, 0.06, bl * 0.7]} />
        <mesh geometry={BOX} material={fur} position={[0, 0.33, headZ]} scale={[bw * 0.9, 0.16, 0.16]} castShadow />
        {kind === "dog" && <mesh geometry={BOX} material={pale} position={[0, 0.29, headZ + 0.11]} scale={[0.12, 0.08, 0.1]} />}
        {[-1, 1].map((sx, i) =>
          look.ear === "pointy" ? (
            <mesh key={i} geometry={BOX} material={fur} position={[sx * 0.06, 0.43, headZ]} scale={[0.05, 0.07, 0.03]} rotation={[0, 0, -sx * 0.3]} />
          ) : look.ear === "floppy" ? (
            <mesh key={i} geometry={BOX} material={mat("#713f12")} position={[sx * 0.13, 0.31, headZ - 0.02]} scale={[0.04, 0.14, 0.08]} />
          ) : (
            <mesh key={i} geometry={BOX} material={fur} position={[sx * 0.05, 0.52, headZ - 0.03]} scale={[0.045, 0.22, 0.04]} rotation={[-0.15, 0, -sx * 0.12]} />
          ),
        )}
        {[-0.045, 0.045].map((x, i) => (
          <mesh key={i} geometry={BOX} material={mat(kind === "rabbit" ? "#be123c" : "#14532d")} position={[x, 0.35, headZ + 0.082]} scale={[0.03, 0.03, 0.01]} />
        ))}
        {[
          [-bw * 0.35, bl * 0.33],
          [bw * 0.35, bl * 0.33],
          [-bw * 0.35, -bl * 0.33],
          [bw * 0.35, -bl * 0.33],
        ].map(([x, z], i) => (
          <mesh key={i} geometry={BOX} material={fur} position={[x, 0.07, z]} scale={[0.05, 0.14, 0.05]} />
        ))}
        {kind === "rabbit" ? (
          <mesh position={[0, 0.24, -bl / 2 - 0.03]} material={pale}>
            <sphereGeometry args={[0.06, 8, 8]} />
          </mesh>
        ) : (
          <mesh ref={tail} geometry={BOX} material={fur} position={[0, 0.3, -bl / 2 - 0.06]} scale={[0.04, kind === "dog" ? 0.18 : 0.24, 0.04]} />
        )}
      </group>
      <Html center position={[0, 0.75, 0]} style={{ pointerEvents: "none" }} zIndexRange={[12, 0]}>
        <div className="whitespace-nowrap rounded-full bg-white/90 px-1.5 text-[10px] font-semibold text-[#0f172a] shadow">{kind === "dog" ? "🐶" : kind === "rabbit" ? "🐰" : "🐱"} {name}</div>
      </Html>
    </group>
  );
}

// ---------------------------------------------------------------- wildlife
/** Birds circling over the Atrium and butterflies near the plants (day); fireflies by the pond and garden (night). */
function Wildlife({ night }: { night: boolean }) {
  const birds = useRef<THREE.Group>(null);
  const flies = useRef<THREE.Group>(null);
  const ff = useRef<THREE.InstancedMesh>(null);
  const bfly = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ cx: 14 + ((i * 5.3) % 23), cz: i % 3 === 0 ? 27.5 : 10.5 + ((i * 2.7) % 5.5), r: 0.8 + (i % 3) * 0.4, sp: 0.6 + (i % 4) * 0.15, c: ["#fde047", "#f9a8d4", "#93c5fd", "#fdba74"][i % 4] })), []);
  const fireflies = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ x: i < 22 ? 21 + ((i * 3.7) % 8) : 2 + ((i * 7.1) % 48), z: i < 22 ? 11 + ((i * 1.9) % 4) : 26 + ((i * 1.3) % 3.5), ph: i * 1.7 })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    birds.current?.children.forEach((b, i) => {
      const a = t * (0.18 + i * 0.03) + i * 2.1;
      const r = 7 + i * 1.8;
      b.position.set(25 + Math.cos(a) * r, 6.5 + i * 0.6 + Math.sin(t * 0.8 + i) * 0.3, 13 + Math.sin(a) * r * 0.55);
      b.rotation.y = -a;
      const flap = Math.sin(t * 9 + i) * 0.6;
      (b.children[1] as THREE.Object3D).rotation.x = flap;
      (b.children[2] as THREE.Object3D).rotation.x = -flap;
    });
    flies.current?.children.forEach((f, i) => {
      const p = bfly[i];
      const a = t * p.sp + i;
      f.position.set(p.cx + Math.cos(a) * p.r + Math.sin(t * 2.3 + i) * 0.2, 1.1 + Math.sin(t * 1.7 + i) * 0.4, p.cz + Math.sin(a * 1.3) * p.r * 0.7);
      f.rotation.y = -a;
      const w = Math.abs(Math.sin(t * 14 + i));
      (f.children[0] as THREE.Object3D).rotation.z = w;
      (f.children[1] as THREE.Object3D).rotation.z = -w;
    });
    const m = ff.current;
    if (m) {
      fireflies.forEach((p, i) => {
        dummy.position.set(p.x + Math.sin(t * 0.4 + p.ph) * 0.8, 0.6 + Math.sin(t * 0.7 + p.ph) * 0.4, p.z + Math.cos(t * 0.35 + p.ph) * 0.8);
        dummy.scale.setScalar(0.05 * (0.4 + Math.max(0, Math.sin(t * 2 + p.ph))));
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <group>
      {!night && (
        <>
          <group ref={birds}>
            {[0, 1, 2].map((i) => (
              <group key={i}>
                <mesh geometry={BOX} scale={[0.1, 0.08, 0.3]} material={mat("#334155")} />
                <mesh geometry={PLANE} position={[-0.2, 0, 0]} scale={[0.4, 0.14, 1]} rotation={[0, 0, 0]} material={mat("#475569")} />
                <mesh geometry={PLANE} position={[0.2, 0, 0]} scale={[0.4, 0.14, 1]} material={mat("#475569")} />
              </group>
            ))}
          </group>
          <group ref={flies}>
            {bfly.map((p, i) => (
              <group key={i}>
                <mesh geometry={PLANE} position={[-0.05, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.1, 0.08, 1]} material={mat(p.c, { emissive: p.c, ei: 0.2 })} />
                <mesh geometry={PLANE} position={[0.05, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.1, 0.08, 1]} material={mat(p.c, { emissive: p.c, ei: 0.2 })} />
              </group>
            ))}
          </group>
        </>
      )}
      {night && (
        <instancedMesh ref={ff} args={[undefined, undefined, fireflies.length]} frustumCulled={false}>
          <sphereGeometry args={[1, 6, 6]} />
          <meshBasicMaterial color="#d9f99d" toneMapped={false} />
        </instancedMesh>
      )}
    </group>
  );
}

/** Everything alive around the campus. */
export function CampusLife({ night }: { night: boolean }) {
  // only on the Atrium Campus plan (the warehouse and atrium exist)
  const hasCampus = useOffice((s) => s.furniture.some((f) => f.type === "conveyor"));
  if (!hasCampus) return null;
  return (
    <group>
      <VanRun />
      <Forklift />
      <OfficePet />
      <Wildlife night={night} />
    </group>
  );
}
