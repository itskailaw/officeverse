"use client";

// The "wow" layer: a miniature-diorama finish (glow, tilt-shift, vignette), drifting clouds with
// soft shadows over the campus, and a distant city skyline that lights up at night.

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { EffectComposer, Bloom, TiltShift2, Vignette } from "@react-three/postprocessing";
import { OFFICE_D, OFFICE_W } from "@/lib/office/layout";
import { useWeather } from "@/lib/office/weather";

/** Post effects by graphics level: High = glow + tilt-shift + vignette, Balanced = glow + vignette, Battery = none. */
export function DioramaFx({ level, overview }: { level: "high" | "balanced" | "battery"; overview: boolean }) {
  if (level === "battery") return null;
  return (
    <EffectComposer multisampling={level === "high" ? 4 : 0} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.92} luminanceSmoothing={0.2} />
      {level === "high" && overview ? <TiltShift2 blur={0.09} taper={0.6} start={[0.5, 0.0]} end={[0.5, 1.0]} samples={8} /> : <></>}
      <Vignette offset={0.32} darkness={0.42} />
    </EffectComposer>
  );
}

const SPH = new THREE.SphereGeometry(1, 10, 8);
const CIRCLE = new THREE.CircleGeometry(1, 24);

/** Fluffy clouds drifting over the campus, each with a soft shadow sliding across the ground. */
export function Clouds({ night, overview = true }: { night: boolean; overview?: boolean }) {
  const cloudy = useWeather((s) => !!s.w?.cloudy);
  const raining = useWeather((s) => !!s.w?.raining);
  const group = useRef<THREE.Group>(null);
  const shadows = useRef<THREE.Group>(null);
  const clouds = useMemo(
    () =>
      Array.from({ length: raining ? 9 : cloudy ? 7 : 5 }, (_, i) => ({
        x: -40 + i * 26 + (i % 2) * 7,
        z: -12 + ((i * 17) % 46),
        y: 20 + (i % 3) * 2.5,
        s: 1 + (i % 3) * 0.35,
        speed: 0.6 + (i % 4) * 0.15,
        puffs: Array.from({ length: 5 }, (_, k) => [(k - 2) * 1.6 + ((k * 7) % 3) * 0.3, (k % 2) * 0.7, ((k * 5) % 3) * 0.6 - 0.6, 1.4 + ((k * 3) % 4) * 0.35] as const),
      })),
    [cloudy, raining],
  );
  const colour = raining ? "#cbd5e1" : night ? "#334155" : "#ffffff";
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const span = OFFICE_W + 140;
    group.current?.children.forEach((c, i) => {
      c.position.x += clouds[i].speed * d;
      if (c.position.x > OFFICE_W + 70) c.position.x -= span;
      const sh = shadows.current?.children[i];
      if (sh) sh.position.set(c.position.x - 3, 0.025, c.position.z + 2);
    });
  });
  return (
    <group>
      <group ref={group} visible={!overview}>
        {clouds.map((c, i) => (
          <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
            {c.puffs.map(([x, y, z, r], k) => (
              <mesh key={k} geometry={SPH} position={[x, y, z]} scale={[r, r * 0.6, r * 0.8]}>
                <meshStandardMaterial color={colour} roughness={1} transparent opacity={night ? 0.18 : 0.92} depthWrite={!night} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      {!night && (
        <group ref={shadows}>
          {clouds.map((c, i) => (
            <mesh key={i} geometry={CIRCLE} rotation={[-Math.PI / 2, 0, 0]} position={[c.x, 0.025, c.z]} scale={[5 * c.s, 3 * c.s, 1]} renderOrder={2}>
              <meshBasicMaterial color="#0f172a" transparent opacity={raining ? 0.04 : 0.08} depthWrite={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

/** A ring of distant towers around the site; their windows light up after dark. */
export function Skyline({ night }: { night: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const lit = useRef<THREE.InstancedMesh>(null);
  const towers = useMemo(() => {
    const out: { x: number; z: number; w: number; h: number; d: number }[] = [];
    const cx = OFFICE_W / 2;
    const cz = OFFICE_D / 2;
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2 + ((i * 37) % 7) * 0.01;
      const r = 120 + ((i * 53) % 40);
      out.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, w: 6 + ((i * 13) % 6), d: 6 + ((i * 7) % 5), h: 14 + ((i * 29) % 46) });
    }
    return out;
  }, []);
  const set = (m: THREE.InstancedMesh | null, grow: number) => {
    if (!m) return;
    const o = new THREE.Object3D();
    towers.forEach((t, i) => {
      o.position.set(t.x, t.h / 2, t.z);
      o.scale.set(t.w + grow, t.h + grow * 0.5, t.d + grow);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  return (
    <group>
      <instancedMesh ref={(m) => set((ref.current = m), 0)} args={[undefined, undefined, towers.length]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={night ? "#1e293b" : "#a9b8cc"} roughness={0.8} />
      </instancedMesh>
      {night && (
        <instancedMesh ref={(m) => set((lit.current = m), 0.04)} args={[undefined, undefined, towers.length]} frustumCulled={false}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial color="#fcd34d" transparent opacity={0.16} toneMapped={false} depthWrite={false} />
        </instancedMesh>
      )}
    </group>
  );
}
