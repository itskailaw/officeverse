"use client";

// Atrium campus + warehouse pieces: conveyor belt, pallet racks, delivery van and roller door
// for the shop's packing floor; koi pond, stage and trees for the courtyard.

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { FurnitureItem } from "@/lib/data/types";
import { useLive } from "@/lib/integrations/client";
import { mat, makeScreenTexture } from "./materials";
import { useVanTrip } from "@/lib/office/van";
import { TrophyWall } from "./Insights";
import { useOffice } from "@/lib/store/office-store";
import { towerFill } from "@/lib/office/room-status";
import { demoEcommerce } from "@/lib/data/demo";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
const PLANE = new THREE.PlaneGeometry(1, 1);
type V3 = [number, number, number];
const B = ({ p, s, c, m, r, shadow = true }: { p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; shadow?: boolean }) => (
  <mesh geometry={BOX} position={p} scale={s} rotation={r} material={m ?? mat(c ?? "#fff")} castShadow={shadow} receiveShadow />
);
const C = ({ p, s, c, m, r }: { p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3 }) => (
  <mesh geometry={CYL} position={p} scale={s} rotation={r} material={m ?? mat(c ?? "#fff")} castShadow receiveShadow />
);

const BOX_COLORS = ["#c08a4a", "#b27a3d", "#d4a15f", "#a86f34"];

// ---------------------------------------------------------------- warehouse
/** Belt conveyor along local x; parcels ride from -x (racks) to +x (packing). Busier when there are orders to ship. */
function Conveyor({ w }: { w: number }) {
  const parcels = useRef<THREE.Group>(null);
  const belt = useRef<THREE.MeshStandardMaterial>(null);
  const n = Math.max(4, Math.round(w / 1.4));
  const tex = useMemo(() => {
    const t = makeScreenTexture(
      (g, W, H) => {
        g.fillStyle = "#1f2937";
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#374151";
        for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 6, H);
      },
      256,
      32,
    );
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(w * 2, 1);
    return t;
  }, [w]);
  useFrame((_, dt) => {
    const toShip = useLive.getState().summary?.toPack.total ?? 6;
    const speed = toShip > 0 ? 0.55 : 0.15;
    tex.offset.x -= dt * speed * 2;
    const g = parcels.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      c.position.x += dt * speed;
      if (c.position.x > w / 2 - 0.4) c.position.x = -w / 2 + 0.4;
      c.visible = toShip > 0 || i % 3 === 0;
    });
  });
  return (
    <group>
      {/* frame + legs */}
      <B p={[0, 0.78, 0]} s={[w, 0.08, 0.86]} c="#475569" />
      {Array.from({ length: Math.ceil(w / 2) + 1 }).map((_, i) => {
        const x = -w / 2 + 0.2 + (i * (w - 0.4)) / Math.ceil(w / 2);
        return (
          <group key={i}>
            <B p={[x, 0.38, -0.36]} s={[0.07, 0.76, 0.07]} c="#334155" />
            <B p={[x, 0.38, 0.36]} s={[0.07, 0.76, 0.07]} c="#334155" />
          </group>
        );
      })}
      {/* the belt */}
      <mesh geometry={PLANE} position={[0, 0.825, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[w - 0.1, 0.7, 1]} receiveShadow>
        <meshStandardMaterial ref={belt} map={tex} roughness={0.8} />
      </mesh>
      {/* safety-yellow side rails */}
      <B p={[0, 0.9, -0.42]} s={[w, 0.1, 0.05]} c="#facc15" />
      <B p={[0, 0.9, 0.42]} s={[w, 0.1, 0.05]} c="#facc15" />
      <group ref={parcels}>
        {Array.from({ length: n }).map((_, i) => (
          <mesh key={i} geometry={BOX} position={[-w / 2 + 0.4 + (i * (w - 0.8)) / n, 0.98, (i % 2 ? 0.08 : -0.06)]} scale={[0.42 + (i % 3) * 0.06, 0.28 + (i % 2) * 0.06, 0.36]} material={mat(BOX_COLORS[i % 4])} castShadow />
        ))}
      </group>
    </group>
  );
}

/** Tall pallet rack stacked with cartons (local front +z). */
function PalletRack({ w }: { w: number }) {
  const levels = [0.12, 0.95, 1.78];
  return (
    <group>
      {[-w / 2 + 0.06, w / 2 - 0.06].map((x, i) => (
        <group key={i}>
          <B p={[x, 1.25, -0.4]} s={[0.08, 2.5, 0.08]} c="#1d4ed8" />
          <B p={[x, 1.25, 0.4]} s={[0.08, 2.5, 0.08]} c="#1d4ed8" />
        </group>
      ))}
      {levels.map((y, li) => (
        <group key={li}>
          <B p={[0, y + 0.05, -0.4]} s={[w, 0.08, 0.07]} c="#f97316" />
          <B p={[0, y + 0.05, 0.4]} s={[w, 0.08, 0.07]} c="#f97316" />
          <B p={[0, y + 0.1, 0]} s={[w - 0.2, 0.03, 0.8]} c="#a8a29e" shadow={false} />
          {Array.from({ length: Math.max(2, Math.floor(w / 0.6)) }).map((_, i, arr) => {
            const bw = (w - 0.3) / arr.length;
            const h = 0.42 + ((i + li) % 3) * 0.1;
            return <B key={i} p={[-w / 2 + 0.15 + bw * (i + 0.5), y + 0.12 + h / 2, 0]} s={[bw - 0.06, h, 0.66]} c={BOX_COLORS[(i + li) % 4]} />;
          })}
        </group>
      ))}
    </group>
  );
}

/** White delivery van backed into the loading bay (cab towards local +z). */
function DeliveryVan({ d }: { d: number }) {
  const away = useVanTrip((v) => v.phase !== "parked");
  if (away) return null;
  return <VanBody d={d} />;
}

/** The van itself (also driven around outside by the delivery run). */
export function VanBody({ d = 5.2 }: { d?: number }) {
  const L = d;
  // the shop's name on the van; offices set up before the wizard keep the original slogan
  const shop = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.name ?? "Your shop");
  const tagline = useOffice((s) => (s.settings.profile ? "Delivered with care" : "Clean water, delivered"));
  // the company logo (Settings → Office) goes beside the name
  const logoUrl = useOffice((s) => s.settings.logoUrl);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!logoUrl) return setLogo(null);
    const img = new Image();
    img.onload = () => setLogo(img);
    img.onerror = () => setLogo(null);
    img.src = logoUrl;
  }, [logoUrl]);
  const body = mat("#f8fafc", { rough: 0.35, metal: 0.15 });
  const glass = mat("#0f172a", { rough: 0.15, metal: 0.4 });
  const sign = useMemo(
    () =>
      makeScreenTexture(
        (g, W, H) => {
          g.fillStyle = "#f8fafc";
          g.fillRect(0, 0, W, H);
          g.fillStyle = "#0ea5e9";
          g.fillRect(0, H * 0.68, W, H * 0.16);
          let x0 = 36;
          if (logo) {
            const box = 150;
            const k = Math.min(box / logo.width, box / logo.height);
            const lw = logo.width * k;
            const lh = logo.height * k;
            g.drawImage(logo, 30 + (box - lw) / 2, 30 + (box - lh) / 2, lw, lh);
            x0 = 30 + box + 20;
          }
          g.fillStyle = "#0f172a";
          g.font = "800 58px system-ui, sans-serif";
          g.fillText(shop.toUpperCase(), x0, 118, W - x0 - 24);
          g.font = "600 36px system-ui, sans-serif";
          g.fillStyle = "#0369a1";
          g.fillText(tagline, x0 + 4, 172, W - x0 - 34);
        },
        640,
        280,
      ),
    [shop, tagline, logo],
  );
  useEffect(() => () => sign.dispose(), [sign]);
  return (
    <group>
      {/* cargo box */}
      <mesh geometry={BOX} position={[0, 1.35, -L * 0.14]} scale={[2.05, 2.1, L * 0.68]} material={body} castShadow receiveShadow />
      {[-1.03, 1.03].map((x, i) => (
        <mesh key={i} geometry={PLANE} position={[x * 1.001, 1.45, -L * 0.14]} rotation={[0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]} scale={[L * 0.64, 1.0, 1]}>
          <meshStandardMaterial map={sign} roughness={0.5} />
        </mesh>
      ))}
      {/* cab */}
      <mesh geometry={BOX} position={[0, 1.0, L * 0.3]} scale={[1.95, 1.4, L * 0.22]} material={body} castShadow receiveShadow />
      <mesh geometry={BOX} position={[0, 1.38, L * 0.41]} scale={[1.75, 0.55, 0.04]} material={glass} />
      {[-0.99, 0.99].map((x, i) => (
        <mesh key={i} geometry={BOX} position={[x, 1.38, L * 0.3]} scale={[0.04, 0.5, L * 0.14]} material={glass} />
      ))}
      <B p={[0, 0.45, L * 0.415]} s={[1.9, 0.25, 0.08]} c="#334155" />
      {[-0.7, 0.7].map((x, i) => (
        <mesh key={i} geometry={BOX} position={[x, 0.72, L * 0.414]} scale={[0.3, 0.14, 0.03]} material={mat("#fef9c3", { emissive: "#fef08a", ei: 0.6 })} />
      ))}
      {/* wheels */}
      {[-1, 1].flatMap((sx) =>
        [L * 0.3, -L * 0.3].map((z, i) => <C key={`${sx}${i}`} p={[sx * 0.95, 0.38, z]} s={[0.76, 0.28, 0.76]} r={[0, 0, Math.PI / 2]} c="#111827" />),
      )}
      {/* open rear doors with a few cartons inside */}
      <B p={[-1.0, 1.3, -L * 0.48 - 0.35]} s={[0.05, 1.9, 0.7]} c="#e2e8f0" r={[0, 0.5, 0]} />
      <B p={[1.0, 1.3, -L * 0.48 - 0.35]} s={[0.05, 1.9, 0.7]} c="#e2e8f0" r={[0, -0.5, 0]} />
      {[-0.5, 0.1, 0.6].map((x, i) => (
        <B key={i} p={[x, 0.65 + (i % 2) * 0.2, -L * 0.42]} s={[0.45, 0.4 + (i % 2) * 0.1, 0.4]} c={BOX_COLORS[i]} />
      ))}
    </group>
  );
}

/** Roll-up loading-bay door on a wall (front = local +z), with hazard stripes and a sign. */
function RollerDoor({ w }: { w: number }) {
  const open = useVanTrip((v) => v.doorOpen);
  const slats = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = slats.current;
    if (!g) return;
    const want = open ? 0.12 : 1;
    g.scale.y += (want - g.scale.y) * Math.min(1, dt * 1.5);
    g.position.y = (1 - g.scale.y) * 2.6;
  });
  const sign = useMemo(
    () =>
      makeScreenTexture(
        (g, W, H) => {
          g.fillStyle = "#facc15";
          g.fillRect(0, 0, W, H);
          g.fillStyle = "#111827";
          g.font = "800 64px system-ui, sans-serif";
          g.textAlign = "center";
          g.fillText("LOADING BAY", W / 2, H / 2 + 22);
        },
        512,
        96,
      ),
    [],
  );
  return (
    <group>
      <group ref={slats}>
        {Array.from({ length: 12 }).map((_, i) => (
          <B key={i} p={[0, 0.2 + i * 0.22, 0.04]} s={[w, 0.18, 0.04]} c={i % 2 ? "#94a3b8" : "#a3b1c4"} shadow={false} />
        ))}
      </group>
      <B p={[-w / 2 - 0.08, 1.4, 0.06]} s={[0.12, 2.8, 0.12]} c="#334155" />
      <B p={[w / 2 + 0.08, 1.4, 0.06]} s={[0.12, 2.8, 0.12]} c="#334155" />
      {Array.from({ length: 8 }).map((_, i) => (
        <B key={i} p={[-w / 2 + (i + 0.5) * (w / 8), 0.06, 0.6]} s={[w / 8 - 0.02, 0.012, 0.5]} c={i % 2 ? "#111827" : "#facc15"} shadow={false} />
      ))}
      <mesh geometry={PLANE} position={[0, 2.95, 0.08]} scale={[1.8, 0.34, 1]}>
        <meshBasicMaterial map={sign} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- atrium
/** Koi pond: stone rim, rippling water, lily pads and fish swimming in loops. */
function KoiPond({ w, d, night }: { w: number; d: number; night?: boolean }) {
  const fish = useRef<THREE.Group>(null);
  const water = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (water.current) water.current.emissiveIntensity = (night ? 0.85 : 0.12) + Math.sin(t * 1.3) * (night ? 0.12 : 0.04);
    fish.current?.children.forEach((f, i) => {
      const a = t * (0.35 + i * 0.07) + i * 1.7;
      const rx = (w / 2 - 0.7) * (0.55 + (i % 3) * 0.15);
      const rz = (d / 2 - 0.5) * (0.5 + (i % 2) * 0.25);
      f.position.set(Math.cos(a) * rx, 0.27, Math.sin(a) * rz);
      f.rotation.y = -a + Math.PI;
    });
  });
  return (
    <group>
      {/* stone rim (squashed cylinders) */}
      <mesh geometry={CYL} position={[0, 0.17, 0]} scale={[w, 0.34, d]} material={mat("#9ca3af", { rough: 0.95 })} castShadow receiveShadow />
      <mesh geometry={CYL} position={[0, 0.25, 0]} scale={[w - 0.45, 0.2, d - 0.45]}>
        <meshStandardMaterial ref={water} color="#0e7490" emissive="#22d3ee" emissiveIntensity={0.12} roughness={0.08} metalness={0.2} transparent opacity={0.92} />
      </mesh>
      {[
        [-w * 0.28, -d * 0.15],
        [w * 0.18, d * 0.2],
        [w * 0.32, -d * 0.18],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.36, z]}>
          <mesh geometry={CYL} scale={[0.5, 0.02, 0.5]} material={mat("#15803d")} />
          {i === 1 && <mesh geometry={CYL} position={[0.05, 0.08, 0]} scale={[0.14, 0.12, 0.14]} material={mat("#f9a8d4")} />}
        </group>
      ))}
      <group ref={fish}>
        {["#f97316", "#fafafa", "#ef4444", "#fb923c"].map((c, i) => (
          <group key={i}>
            <mesh geometry={BOX} scale={[0.32, 0.07, 0.11]} material={mat(c, { emissive: c, ei: 0.15 })} />
            <mesh geometry={BOX} position={[-0.2, 0, 0]} scale={[0.1, 0.05, 0.14]} material={mat(c)} />
          </group>
        ))}
      </group>
      {night && <pointLight position={[0, 2.4, 0]} intensity={6} distance={13} decay={1.4} color="#ffe2b0" />}
      {/* stepping stones across one side */}
      {[-0.9, 0, 0.9].map((x, i) => (
        <mesh key={i} geometry={CYL} position={[x, 0.36, d / 2 - 0.12]} scale={[0.5, 0.06, 0.4]} material={mat("#d6d3d1")} receiveShadow />
      ))}
    </group>
  );
}

/** Small wooden stage with steps, a mic stand and a backdrop — the morning stand-up spot. */
function Stage({ w, d, night }: { w: number; d: number; night?: boolean }) {
  return (
    <group>
      <B p={[0, 0.2, -0.15]} s={[w, 0.4, d - 0.3]} c="#9a6a3f" />
      {[0, 1].map((i) => (
        <B key={i} p={[0, 0.07 + i * 0.13, d / 2 - 0.22 + i * -0.0]} s={[w * (0.7 - i * 0.15), 0.14 + i * 0.13, 0.32 - i * 0.12]} c="#b07d4f" />
      ))}
      {/* backdrop */}
      <B p={[0, 1.4, -d / 2 + 0.08]} s={[w * 0.8, 2.0, 0.08]} c="#1e3a5f" />
      <B p={[0, 2.2, -d / 2 + 0.13]} s={[w * 0.7, 0.32, 0.02]} m={mat("#fbbf24", { emissive: "#fbbf24", ei: night ? 1.2 : 0.35 })} shadow={false} />
      {/* mic stand */}
      <C p={[0.4, 0.95, 0.1]} s={[0.04, 1.1, 0.04]} c="#111827" />
      <C p={[0.4, 1.52, 0.12]} s={[0.09, 0.14, 0.09]} c="#334155" />
      {night && <pointLight position={[0, 2.6, 0.6]} intensity={2.4} distance={6} color="#fde68a" />}
    </group>
  );
}

/** Courtyard tree (frangipani-ish: twisted trunk, layered canopy, a few blossoms). */
function Tree({ color }: { color?: string }) {
  const seed = useMemo(() => Math.random(), []);
  const leaf = color ?? (seed > 0.5 ? "#3f8f4e" : "#4c9f5a");
  return (
    <group rotation={[0, seed * Math.PI * 2, 0]}>
      <mesh geometry={CYL} position={[0, 0.06, 0]} scale={[1.0, 0.12, 1.0]} material={mat("#78716c", { rough: 0.95 })} receiveShadow />
      <C p={[0, 1.2, 0]} s={[0.22, 2.4, 0.22]} c="#7c5a3c" />
      <C p={[0.3, 2.1, 0]} s={[0.14, 0.9, 0.14]} r={[0, 0, -0.6]} c="#7c5a3c" />
      {[
        [0, 2.75, 0, 1.6],
        [0.6, 2.45, 0.3, 1.1],
        [-0.5, 2.5, -0.35, 1.15],
      ].map(([x, y, z, s], i) => (
        <mesh key={i} position={[x, y, z]} scale={[s, s * 0.62, s]} castShadow>
          <icosahedronGeometry args={[0.6, 1]} />
          <meshStandardMaterial color={leaf} roughness={0.85} flatShading />
        </mesh>
      ))}
      {[
        [0.5, 3.05, 0.4],
        [-0.4, 2.95, 0.5],
        [0.1, 3.15, -0.5],
      ].map((p, i) => (
        <mesh key={i} geometry={BOX} position={p as V3} scale={0.12} material={mat("#fff7ed", { emissive: "#fde68a", ei: 0.2 })} />
      ))}
    </group>
  );
}

/** Stone paving laid flush on the courtyard lawn (one texture tile per ~0.6 m). */
function Paving({ w, d }: { w: number; d: number }) {
  const tex = useMemo(() => {
    const t = makeScreenTexture(
      (g, W, H) => {
        g.fillStyle = "#cfc6b8";
        g.fillRect(0, 0, W, H);
        const tones = ["#d9d1c4", "#c9bfae", "#ddd6ca", "#c3b9a8"];
        const n = 4;
        const s = W / n;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            g.fillStyle = tones[(x * 3 + y * 5) % tones.length];
            g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
          }
      },
      128,
      128,
    );
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(1, w / 2.4), Math.max(1, d / 2.4));
    return t;
  }, [w, d]);
  return (
    <mesh geometry={PLANE} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, d, 1]} receiveShadow>
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
}


// ---------------------------------------------------------------- warehouse detail
/** Painted safety lines on the floor: a yellow border, or a black-and-yellow hatched bay. */
function FloorLines({ w, d, hatch }: { w: number; d: number; hatch?: boolean }) {
  const yellow = mat("#facc15", { rough: 0.7 });
  const lw = 0.1;
  return (
    <group position={[0, 0.014, 0]}>
      {[
        [0, -d / 2, w, lw],
        [0, d / 2, w, lw],
        [-w / 2, 0, lw, d],
        [w / 2, 0, lw, d],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={i} geometry={PLANE} material={yellow} position={[x, 0, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[sx, sz, 1]} receiveShadow />
      ))}
      {hatch &&
        Array.from({ length: Math.floor(w / 0.5) }).map((_, i) => (
          <mesh key={i} geometry={PLANE} material={i % 2 ? yellow : mat("#111827")} position={[-w / 2 + 0.25 + i * 0.5, 0.001, -d / 2 + 0.3]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.5, 0.45, 1]} />
        ))}
    </group>
  );
}

/** Wooden pallet with shrink-wrapped cartons. */
function Pallet() {
  return (
    <group>
      {[-0.45, 0, 0.45].map((z, i) => (
        <B key={i} p={[0, 0.06, z]} s={[1.2, 0.12, 0.12]} c="#a16207" />
      ))}
      <B p={[0, 0.14, 0]} s={[1.2, 0.04, 1.0]} c="#ca8a04" />
      {[
        [-0.3, -0.25],
        [0.3, -0.25],
        [-0.3, 0.25],
        [0.3, 0.25],
      ].map(([x, z], i) => (
        <B key={i} p={[x, 0.42, z]} s={[0.56, 0.52, 0.46]} c={BOX_COLORS[i]} />
      ))}
      <B p={[0, 0.9, 0]} s={[0.56, 0.44, 0.46]} c={BOX_COLORS[2]} />
      <mesh geometry={BOX} position={[0, 0.6, 0]} scale={[1.16, 1.0, 0.96]} material={mat("#e0f2fe", { opacity: 0.25, rough: 0.1 })} />
    </group>
  );
}

/** Live dispatch board: today's orders and parcels, from the real figures. */
function ShipBoard({ w, night }: { w: number; night?: boolean }) {
  const summary = useLive((s) => s.summary);
  const tex = useMemo(
    () =>
      makeScreenTexture(
        (g, W, H) => {
          g.fillStyle = "#0b1424";
          g.fillRect(0, 0, W, H);
          g.fillStyle = "#38bdf8";
          g.font = "700 34px system-ui, sans-serif";
          g.fillText("DISPATCH", 28, 52);
          g.fillStyle = "#64748b";
          g.font = "500 22px system-ui, sans-serif";
          g.fillText(summary ? "live from Shopee & Lazada" : "waiting for live data", 210, 50);
          const tiles: [string, string, string][] = summary
            ? [
                ["Orders today", String(summary.today.orders), "#f8fafc"],
                ["To arrange", String(summary.toPack.readyToShip), "#fbbf24"],
                ["To ship", String(summary.toPack.processed), "#38bdf8"],
                ["Urgent", String(summary.toPack.urgent), summary.toPack.urgent ? "#f87171" : "#34d399"],
              ]
            : [
                ["Orders today", "—", "#f8fafc"],
                ["To arrange", "—", "#fbbf24"],
                ["To ship", "—", "#38bdf8"],
                ["Urgent", "—", "#34d399"],
              ];
          tiles.forEach(([label, v, c], i) => {
            const x = 28 + i * 240;
            g.fillStyle = "#13294a";
            g.fillRect(x, 80, 220, 150);
            g.fillStyle = "#94a3b8";
            g.font = "500 22px system-ui, sans-serif";
            g.fillText(label, x + 16, 116);
            g.fillStyle = c;
            g.font = "800 64px system-ui, sans-serif";
            g.fillText(v, x + 16, 196);
          });
        },
        1000,
        260,
      ),
    [summary],
  );
  return (
    <group position={[0, 1.7, 0]}>
      <B p={[0, 0, -0.03]} s={[w + 0.1, (w / 1000) * 260 + 0.1, 0.06]} c="#111827" shadow={false} />
      <mesh geometry={PLANE} position={[0, 0, 0.005]} scale={[w, (w / 1000) * 260, 1]}>
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------- greenery & lights
/** Courtyard lamp post: warm light after dark. */
function LampPost({ night }: { night?: boolean }) {
  return (
    <group>
      <C p={[0, 0.08, 0]} s={[0.36, 0.16, 0.36]} c="#1f2937" />
      <C p={[0, 1.5, 0]} s={[0.08, 2.9, 0.08]} c="#1f2937" />
      <mesh geometry={CYL} position={[0, 3.05, 0]} scale={[0.34, 0.36, 0.34]} material={mat("#fef3c7", { emissive: "#fcd34d", ei: night ? 2.2 : 0.15 })} />
      <C p={[0, 3.28, 0]} s={[0.42, 0.08, 0.42]} c="#1f2937" />
    </group>
  );
}

/** Living green wall: a timber frame full of layered foliage (wall-mounted, front = local +z). One draw call for all the leaves. */
function GreenWall({ w }: { w: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const leaves = useMemo(() => {
    const out: { x: number; y: number; s: number; c: string }[] = [];
    const tones = ["#2f7d43", "#3f9c55", "#4caf63", "#256b39", "#5bbd6e"];
    let k = 0;
    for (let y = 0.45; y < 2.35; y += 0.26)
      for (let x = -w / 2 + 0.18; x < w / 2 - 0.1; x += 0.24) out.push({ x: x + ((k * 37) % 7) * 0.012, y, s: 0.2 + ((k * 13) % 5) * 0.03, c: tones[k++ % tones.length] });
    return out;
  }, [w]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    leaves.forEach((l, i) => {
      o.position.set(l.x, l.y, 0.09);
      o.scale.set(l.s, l.s * 0.8, l.s * 0.6);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, c.set(l.c));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [leaves]);
  return (
    <group>
      <B p={[0, 1.4, 0]} s={[w + 0.12, 2.2, 0.08]} c="#7c5a3c" />
      <instancedMesh ref={ref} args={[undefined, undefined, leaves.length]}>
        <icosahedronGeometry args={[0.6, 0]} />
        <meshStandardMaterial roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}

/** Coconut palm: curved ringed trunk and drooping fronds. */
function Palm() {
  const seed = useMemo(() => Math.random(), []);
  const fronds = 7;
  return (
    <group rotation={[0, seed * Math.PI * 2, 0]}>
      <mesh geometry={CYL} position={[0, 0.06, 0]} scale={[1, 0.12, 1]} material={mat("#78716c", { rough: 0.95 })} receiveShadow />
      {Array.from({ length: 7 }).map((_, i) => (
        <C key={i} p={[Math.sin(i * 0.25) * 0.12, 0.25 + i * 0.5, 0]} s={[0.24 - i * 0.012, 0.52, 0.24 - i * 0.012]} c={i % 2 ? "#8b6b4a" : "#7c5a3c"} />
      ))}
      <group position={[0.3, 3.65, 0]}>
        {Array.from({ length: fronds }).map((_, i) => (
          <group key={i} rotation={[0, (i / fronds) * Math.PI * 2, 0]}>
            <mesh position={[0.75, -0.18, 0]} rotation={[0, 0, -0.45]} scale={[1.6, 0.05, 0.42]} castShadow>
              <boxGeometry args={[1, 1, 1]} />
              <meshStandardMaterial color={i % 2 ? "#3f8f4e" : "#4caf63"} roughness={0.85} />
            </mesh>
          </group>
        ))}
        {[0, 2.1, 4.2].map((a, i) => (
          <mesh key={i} geometry={BOX} position={[Math.cos(a) * 0.15, -0.2, Math.sin(a) * 0.15]} scale={0.16} material={mat("#713f12")} />
        ))}
      </group>
    </group>
  );
}

/** Hanging plant: pot on cords from the ceiling, trailing leaves. */
function HangingPlant() {
  const g = useRef<THREE.Group>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => {
    if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 0.7 + seed) * 0.03;
  });
  return (
    <group ref={g} position={[0, 2.7, 0]}>
      <C p={[0, -0.3, 0]} s={[0.01, 0.6, 0.01]} c="#a8a29e" />
      <C p={[0, -0.72, 0]} s={[0.36, 0.26, 0.36]} c="#e7e5e4" />
      <mesh position={[0, -0.6, 0]} scale={[0.32, 0.18, 0.32]}>
        <icosahedronGeometry args={[0.8, 1]} />
        <meshStandardMaterial color="#3f9c55" roughness={0.9} flatShading />
      </mesh>
      {[0, 1.6, 3.2, 4.6].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 0.2, -0.95 - (i % 2) * 0.15, Math.sin(a) * 0.2]} scale={[0.08, 0.32, 0.08]} material={mat("#4caf63")}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      ))}
    </group>
  );
}


// ---------------------------------------------------------------- money tower & sky deck
/** Glass column in the Atrium that fills with gold as the month's sales approach the target. */
function SalesTower({ night }: { night?: boolean }) {
  const summary = useLive((s) => s.summary);
  const target = useOffice((s) => s.settings.salesTarget ?? 0);
  const demo = useOffice((s) => s.settings.demoMode);
  const mtd = summary?.monthToDate.revenue ?? (demo ? demoEcommerce().mtd : 0);
  const { fill, hit } = towerFill(mtd, target);
  const liquid = useRef<THREE.Mesh>(null);
  const crown = useRef<THREE.MeshStandardMaterial>(null);
  const H = 3.2;
  const label = useMemo(
    () =>
      makeScreenTexture(
        (g, W, Hh) => {
          g.fillStyle = "#0f1f36";
          g.fillRect(0, 0, W, Hh);
          g.fillStyle = "#fbbf24";
          g.font = "800 46px system-ui, sans-serif";
          g.textAlign = "center";
          g.fillText(`RM ${Math.round(mtd).toLocaleString("en-MY")}`, W / 2, 62);
          g.fillStyle = "#cbd5e1";
          g.font = "600 26px system-ui, sans-serif";
          g.fillText(target > 0 ? `${Math.round(fill * 100)}% of RM ${Math.round(target).toLocaleString("en-MY")}` : "set a monthly target on the Dashboard", W / 2, 104);
        },
        512,
        128,
      ),
    [mtd, target, fill],
  );
  useFrame(({ clock }, dt) => {
    const m = liquid.current;
    if (m) {
      const want = Math.max(0.02, fill) * H;
      m.scale.y += (want - m.scale.y) * Math.min(1, dt * 1.5);
      m.position.y = 0.3 + m.scale.y / 2;
    }
    if (crown.current) crown.current.emissiveIntensity = hit ? 1.5 + Math.sin(clock.elapsedTime * 4) * 0.8 : night ? 0.8 : 0.25;
  });
  return (
    <group>
      <C p={[0, 0.15, 0]} s={[1.3, 0.3, 1.3]} c="#1f2937" />
      <mesh ref={liquid} geometry={CYL} position={[0, 0.32, 0]} scale={[0.82, 0.04, 0.82]}>
        <meshStandardMaterial color="#f59e0b" emissive="#fbbf24" emissiveIntensity={night ? 0.9 : 0.35} metalness={0.5} roughness={0.25} />
      </mesh>
      <mesh geometry={CYL} position={[0, 0.3 + H / 2, 0]} scale={[0.95, H, 0.95]}>
        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.22} roughness={0.05} metalness={0.1} depthWrite={false} />
      </mesh>
      {[0.25, 0.5, 0.75].map((k) => (
        <C key={k} p={[0, 0.3 + H * k, 0]} s={[0.98, 0.02, 0.98]} c="#94a3b8" />
      ))}
      <mesh geometry={CYL} position={[0, 0.3 + H + 0.12, 0]} scale={[1.1, 0.22, 1.1]}>
        <meshStandardMaterial ref={crown} color="#fbbf24" emissive="#fbbf24" emissiveIntensity={0.25} metalness={0.7} roughness={0.25} />
      </mesh>
      {/* readout on two sides */}
      {[0, Math.PI].map((r, i) => (
        <mesh key={i} geometry={PLANE} position={[Math.sin(r) * 0.66, 0.62, Math.cos(r) * 0.66]} rotation={[0, r, 0]} scale={[1.0, 0.25, 1]}>
          <meshBasicMaterial map={label} toneMapped={false} />
        </mesh>
      ))}
      {hit && <pointLight position={[0, 1.6, 0]} intensity={4} distance={6} color="#fbbf24" />}
    </group>
  );
}

/** Raised timber deck on stilts over the garden: loungers, a parasol, planters, string lights. Staff walk underneath. */
function SkyDeck({ w, d, night }: { w: number; d: number; night?: boolean }) {
  const Y = 2.7;
  const timber = mat("#a16207", { rough: 0.7 });
  const post = mat("#57534e", { rough: 0.8 });
  const rail = mat("#e7e5e4", { rough: 0.5 });
  const glass = mat("#bae6fd", { opacity: 0.25, rough: 0.05 });
  return (
    <group>
      {/* posts */}
      {[
        [-w / 2 + 0.2, -d / 2 + 0.2],
        [w / 2 - 0.2, -d / 2 + 0.2],
        [-w / 2 + 0.2, d / 2 - 0.2],
        [w / 2 - 0.2, d / 2 - 0.2],
        [0, -d / 2 + 0.2],
        [0, d / 2 - 0.2],
      ].map(([x, z], i) => (
        <mesh key={i} geometry={BOX} material={post} position={[x, Y / 2, z]} scale={[0.22, Y, 0.22]} castShadow />
      ))}
      {/* floor + fascia */}
      <mesh geometry={BOX} material={timber} position={[0, Y, 0]} scale={[w, 0.16, d]} castShadow receiveShadow />
      <mesh geometry={BOX} material={mat("#78350f")} position={[0, Y - 0.14, 0]} scale={[w + 0.06, 0.12, d + 0.06]} />
      {/* glass railing */}
      {[
        [0, -d / 2 + 0.03, w, 0.04],
        [0, d / 2 - 0.03, w, 0.04],
        [w / 2 - 0.03, 0, 0.04, d],
        [-w / 2 + 0.03, 0.55, 0.04, d - 1.1],
      ].map(([x, z, sx, sz], i) => (
        <group key={i}>
          <mesh geometry={BOX} material={glass} position={[x, Y + 0.5, z]} scale={[sx, 0.85, sz]} />
          <mesh geometry={BOX} material={rail} position={[x, Y + 0.95, z]} scale={[sx + 0.02, 0.05, sz + 0.02]} />
        </group>
      ))}
      {/* sun loungers */}
      {[-w / 2 + 1.8, -w / 2 + 3.3].map((x, i) => (
        <group key={i} position={[x, Y + 0.08, 0.6]}>
          <mesh geometry={BOX} material={mat("#f8fafc")} position={[0, 0.25, 0]} scale={[0.7, 0.1, 1.8]} castShadow />
          <mesh geometry={BOX} material={mat("#f8fafc")} position={[0, 0.5, -0.7]} scale={[0.7, 0.1, 0.6]} rotation={[0.9, 0, 0]} />
          <mesh geometry={BOX} material={mat(i ? "#0ea5e9" : "#f59e0b")} position={[0, 0.31, 0.1]} scale={[0.6, 0.04, 1.3]} />
          {[-0.28, 0.28].map((lx, k) => (
            <mesh key={k} geometry={BOX} material={post} position={[lx, 0.1, 0]} scale={[0.05, 0.2, 1.6]} />
          ))}
        </group>
      ))}
      {/* parasol + round table */}
      <group position={[-w / 2 + 2.55, Y + 0.08, -0.9]}>
        <C p={[0, 0.38, 0]} s={[0.7, 0.04, 0.7]} c="#f8fafc" />
        <C p={[0, 1.2, 0]} s={[0.05, 2.4, 0.05]} c="#57534e" />
        <mesh position={[0, 2.35, 0]} scale={[1.5, 0.35, 1.5]} castShadow>
          <coneGeometry args={[1, 1, 8]} />
          <meshStandardMaterial color="#f97316" roughness={0.7} />
        </mesh>
      </group>
      {/* bar counter + planters at the far end */}
      <mesh geometry={BOX} material={mat("#1e3a5f")} position={[w / 2 - 1.2, Y + 0.6, 0]} scale={[0.6, 1.0, d - 1.2]} castShadow />
      <mesh geometry={BOX} material={mat("#fbbf24", { emissive: "#fbbf24", ei: night ? 0.9 : 0.1 })} position={[w / 2 - 1.5, Y + 0.85, 0]} scale={[0.02, 0.06, d - 1.4]} />
      {[-d / 2 + 0.45, d / 2 - 0.45].map((z, i) => (
        <group key={i} position={[0.2, Y + 0.08, z]}>
          <mesh geometry={BOX} material={mat("#78716c")} position={[0, 0.25, 0]} scale={[2.4, 0.5, 0.5]} />
          {[-0.8, 0, 0.8].map((x, k) => (
            <mesh key={k} position={[x, 0.68, 0]} scale={0.32}>
              <icosahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={k % 2 ? "#3f9c55" : "#4caf63"} flatShading roughness={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      {/* string lights between two masts */}
      {[-w / 2 + 0.3, w / 2 - 0.3].map((x, i) => (
        <C key={i} p={[x, Y + 1.4, 0]} s={[0.05, 2.8, 0.05]} c="#57534e" />
      ))}
      {Array.from({ length: 14 }).map((_, i) => {
        const t = i / 13;
        const x = -w / 2 + 0.3 + t * (w - 0.6);
        const y = Y + 2.6 - Math.sin(t * Math.PI) * 0.5;
        return <mesh key={i} geometry={BOX} position={[x, y, 0]} scale={0.09} material={mat("#fff7d6", { emissive: "#ffd58a", ei: night ? 3 : 0.4 })} />;
      })}
    </group>
  );
}

/** Timber stairs up to the sky deck (rises towards local +x). */
function DeckStairs({ w, d }: { w: number; d: number }) {
  const steps = 11;
  const Y = 2.7;
  return (
    <group>
      {Array.from({ length: steps }).map((_, i) => {
        const h = ((i + 1) / steps) * Y;
        return <mesh key={i} geometry={BOX} material={mat(i % 2 ? "#a16207" : "#b45309", { rough: 0.7 })} position={[-w / 2 + (i + 0.5) * (w / steps), h / 2, 0]} scale={[w / steps + 0.01, h, d]} castShadow receiveShadow />;
      })}
      <mesh geometry={BOX} material={mat("#e7e5e4")} position={[0, Y / 2 + 0.95, d / 2]} scale={[Math.hypot(w, Y), 0.05, 0.05]} rotation={[0, 0, Math.atan2(Y, w)]} />
    </group>
  );
}

/** Models for the campus pieces, or null for other types. */
export function CampusVisual({ item, w, d, night }: { item: FurnitureItem; w: number; d: number; night?: boolean }) {
  switch (item.type) {
    case "conveyor":
      return <Conveyor w={w} />;
    case "pallet_rack":
      return <PalletRack w={w} />;
    case "delivery_van":
      return <DeliveryVan d={d} />;
    case "roller_door":
      return <RollerDoor w={w} />;
    case "koi_pond":
      return <KoiPond w={w} d={d} night={night} />;
    case "stage":
      return <Stage w={w} d={d} night={night} />;
    case "tree":
      return <Tree color={item.color} />;
    case "paving":
      return <Paving w={w} d={d} />;
    case "floor_lines":
      return <FloorLines w={w} d={d} hatch={item.color === "hatch"} />;
    case "pallet":
      return <Pallet />;
    case "ship_board":
      return <ShipBoard w={w} night={night} />;
    case "lamp_post":
      return <LampPost night={night} />;
    case "green_wall":
      return <GreenWall w={w} />;
    case "palm":
      return <Palm />;
    case "hanging_plant":
      return <HangingPlant />;
    case "sales_tower":
      return <SalesTower night={night} />;
    case "sky_deck":
      return <SkyDeck w={w} d={d} night={night} />;
    case "deck_stairs":
      return <DeckStairs w={w} d={d} />;
    case "trophy_wall":
      return <TrophyWall w={w} night={night} />;
    default:
      return null;
  }
}
