"use client";

// Atrium campus + warehouse pieces: conveyor belt, pallet racks, delivery van and roller door
// for Water Guardian's packing floor; koi pond, stage and trees for the courtyard.

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { FurnitureItem } from "@/lib/data/types";
import { useLive } from "@/lib/integrations/client";
import { mat, makeScreenTexture } from "./materials";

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
  const L = d;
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
          g.fillStyle = "#0f172a";
          g.font = "800 58px system-ui, sans-serif";
          g.fillText("WATER GUARDIAN", 36, 118);
          g.font = "600 36px system-ui, sans-serif";
          g.fillStyle = "#0369a1";
          g.fillText("Clean water, delivered", 40, 172);
        },
        640,
        280,
      ),
    [],
  );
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
      {Array.from({ length: 12 }).map((_, i) => (
        <B key={i} p={[0, 0.2 + i * 0.22, 0.04]} s={[w, 0.18, 0.04]} c={i % 2 ? "#94a3b8" : "#a3b1c4"} shadow={false} />
      ))}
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
function KoiPond({ w, d }: { w: number; d: number }) {
  const fish = useRef<THREE.Group>(null);
  const water = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (water.current) water.current.emissiveIntensity = 0.12 + Math.sin(t * 1.3) * 0.04;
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
      return <KoiPond w={w} d={d} />;
    case "stage":
      return <Stage w={w} d={d} night={night} />;
    case "tree":
      return <Tree color={item.color} />;
    case "paving":
      return <Paving w={w} d={d} />;
    default:
      return null;
  }
}
