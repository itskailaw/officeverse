"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { getSim } from "@/lib/office/runtime";
import { useUI } from "@/lib/store/ui-store";
import { CEO_ID } from "@/lib/data/seed";

const EYE = 1.55;
const WALK = 2.6;
const RUN = 4.6;
const TURN = 2.2;

/**
 * First-person walk mode for the CEO: WASD to walk (Shift to run), drag the mouse or Q/E / ←→ to look.
 * The CEO's character is steered by the keyboard and bumps into walls and furniture like everyone else.
 */
export function FirstPersonRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const gl = useThree((s) => s.gl);
  const look = useRef({ yaw: 0, pitch: -0.05 });
  const keys = useRef(new Set<string>());

  // take over the CEO; give them back to the simulation on exit
  useEffect(() => {
    const sim = getSim();
    const me = sim.agents.get(CEO_ID);
    if (me) look.current.yaw = me.heading + Math.PI;
    sim.setManual(CEO_ID, true);
    return () => sim.setManual(CEO_ID, false);
  }, []);

  // keyboard
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e) || useUI.getState().dialog) return;
      const k = e.key.toLowerCase();
      if (k === "escape" || k === "v") {
        useUI.getState().set({ firstPerson: false });
        return;
      }
      if (["w", "a", "s", "d", "q", "e", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.current.add(k);
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase());
    const blur = () => keys.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // drag to look (mouse or one finger)
  useEffect(() => {
    const el = gl.domElement;
    let drag: { x: number; y: number } | null = null;
    const downP = (e: PointerEvent) => (drag = { x: e.clientX, y: e.clientY });
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY };
      look.current.yaw -= dx * 0.0045;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - dy * 0.0035, -1.1, 1.0);
    };
    const upP = () => (drag = null);
    el.addEventListener("pointerdown", downP);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", upP);
    return () => {
      el.removeEventListener("pointerdown", downP);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", upP);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    const sim = getSim();
    const me = sim.agents.get(CEO_ID);
    if (!me) return;
    const k = keys.current;
    const d = Math.min(dt, 0.05);
    if (k.has("q") || k.has("arrowleft")) look.current.yaw += TURN * d;
    if (k.has("e") || k.has("arrowright")) look.current.yaw -= TURN * d;
    const yaw = look.current.yaw;
    // forward is where the camera looks (on the floor plane)
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    let mx = 0;
    let mz = 0;
    if (k.has("w") || k.has("arrowup")) (mx += fx), (mz += fz);
    if (k.has("s") || k.has("arrowdown")) (mx -= fx), (mz -= fz);
    if (k.has("d")) (mx += -fz), (mz += fx);
    if (k.has("a")) (mx -= -fz), (mz -= fx);
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      const sp = (k.has("shift") ? RUN : WALK) * d;
      sim.moveManual(CEO_ID, (mx / len) * sp, (mz / len) * sp, Math.atan2(mx, mz));
    } else if (me.pose === "walk") me.pose = "stand";
    // a gentle head-bob while walking
    const bob = me.pose === "walk" ? Math.sin(me.walkPhase * (k.has("shift") ? 15 : 11)) * 0.035 : 0;
    c.position.set(me.x, EYE + bob, me.z);
    c.rotation.set(look.current.pitch, yaw, 0, "YXZ");
  });

  return <PerspectiveCamera ref={cam} makeDefault fov={72} near={0.05} far={400} position={[0, EYE, 0]} />;
}
