"use client";

import { useWallTab, WALL_SCREENS } from "@/lib/office/wall-tab";
import { WALL_TAB_LABEL } from "@/lib/office/wall-screen";
import { bumpStat } from "@/lib/hooks/useAchievements";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { getSim } from "@/lib/office/runtime";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { useLive } from "@/lib/integrations/client";
import { CEO_ID } from "@/lib/data/seed";
import { findTarget, fpView, useFp, type FpTarget } from "@/lib/office/fp-input";
import { useMoments } from "@/lib/office/moments";
import { playSound } from "@/lib/motion";
import { shootMiniHoop } from "./FunFurniture";
import { runStandup } from "@/lib/hooks/useStaffTalk";

const EYE = 1.55;
const SEATED = 1.08;
const WALK = 2.6;
const RUN = 4.6;
const TURN = 2.2;
/** when the mouse was last freed (Esc frees it; that same Esc shouldn't also leave walk mode) */
let unlockedAt = 0;

/** What E does for a target. */
function useTarget(t: FpTarget, look: { yaw: number }) {
  const ui = useUI.getState();
  const sim = getSim();
  const sounds = useOffice.getState().settings.sounds;
  if (t.kind === "staff") {
    sim.wave(t.id);
    useMoments.getState().emote(t.id, "🙂", 2500);
    ui.set({ selectedEmployeeId: t.id, panelTab: "chat" });
    return;
  }
  if (t.kind === "seat") {
    if (sim.sitManual(CEO_ID, t.id)) {
      const st = sim.seats.get(t.id);
      if (st) look.yaw = st.facing + Math.PI;
      useFp.getState().set({ sitting: t.id });
    }
    return;
  }
  if (t.kind === "stand") {
    const me = sim.agents.get(CEO_ID);
    if (me) sim.moveManual(CEO_ID, 0, 0, me.heading);
    useFp.getState().set({ sitting: null });
    return;
  }
  furnitureAction(t.type, t.id);
}

/** What using a piece of furniture does (walk mode E, or a click in the overview). */
export function furnitureAction(type: string, id?: string) {
  const ui = useUI.getState();
  const sounds = useOffice.getState().settings.sounds;
  const live = useLive.getState().summary;
  switch (type) {
    case "tv_screen": {
      if (!id || !WALL_SCREENS.has(id)) return ui.set({ dialog: "dashboard" });
      const t = useWallTab.getState().cycle(id);
      playSound("pop", sounds);
      return ui.toast("info", `📺 ${WALL_TAB_LABEL[t]}`, { ms: 1200 });
    }
    case "perf_screen":
    case "exec_desk":
      return ui.set({ dialog: "dashboard", dashboardTab: "overview" });
    case "packing_table":
    case "parcel_stack":
    case "printer":
    case "conveyor":
    case "delivery_van":
      return ui.set({ dialog: "fulfil", fulfilStage: live?.toPack.readyToShip ? "process" : "ship" });
    case "product_shelf":
    case "pallet_rack":
      return ui.set({ dialog: "stock" });
    case "koi_pond":
      bumpStat("koi");
      playSound("pour", sounds);
      return ui.toast("info", ["🐟 The koi swarm for breakfast", "🐟 A big orange one says hi", "🐟 Feeding frenzy!"][Math.floor(Math.random() * 3)]);
    case "stage":
      return void runStandup();
    case "meeting_table":
    case "whiteboard":
      return ui.set({ dialog: "meeting-call" });
    case "reception_desk":
      return ui.set({ dialog: "dashboard", dashboardTab: "org" });
    case "bookshelf":
      return ui.set({ dialog: "purchases" });
    case "server_rack":
      return ui.set({ dialog: "settings", settingsTab: "data" });
    case "mini_hoop":
      shootMiniHoop();
      return ui.toast("success", ["Swish! 🏀", "Nothing but net! 🏀", "Buzzer beater! ⏱️"][Math.floor(Math.random() * 3)]);
    case "court": {
      const made = Math.random() < 0.55;
      useMoments.getState().cheer(made ? 2500 : 0);
      playSound(made ? "ding" : "pop", sounds);
      return ui.toast(made ? "success" : "info", made ? "🏀 Three-pointer! The team cheers" : "🏀 Clang… off the rim. Try again!");
    }
    case "arcade":
      return useFp.getState().set({ game: "parcel" });
    case "pantry_counter":
    case "fridge":
    case "snack_shelf":
      playSound("pour", sounds);
      return ui.toast("info", type === "pantry_counter" ? "☕ Kopi-O, kurang manis. Ahh…" : type === "fridge" ? "🧃 Teh bunga, ice cold" : "🍪 One Tiger biscuit. Okay, two.");
  }
}

/**
 * First-person walk mode for the CEO: WASD / joystick to walk (Shift to run), drag or ← → to look,
 * E (or the Use button) to talk to staff, use screens and machines, or sit down.
 */
export function FirstPersonRig() {
  const cam = useRef<THREE.PerspectiveCamera>(null);
  const gl = useThree((s) => s.gl);
  const look = useRef({ yaw: 0, pitch: -0.05 });
  const keys = useRef(new Set<string>());
  const st = useRef({ scan: 0, step: 0, keysClock: 0, use: useFp.getState().use, linger: "", lingerT: 0, greeted: new Map<string, number>() });

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as Record<string, unknown>).__ovFp = look.current;
  }, []);
  // take over the CEO; give them back to the simulation on exit
  useEffect(() => {
    const sim = getSim();
    const me = sim.agents.get(CEO_ID);
    if (me) look.current.yaw = me.heading + Math.PI;
    sim.setManual(CEO_ID, true);
    return () => {
      fpView.on = false;
      sim.setManual(CEO_ID, false);
      useFp.getState().set({ target: null, sitting: null, joy: { x: 0, y: 0 } });
    };
  }, []);

  // keyboard
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e) || useUI.getState().dialog || useFp.getState().game) return;
      const k = e.key.toLowerCase();
      if (k === "escape" && (useFp.getState().locked || Date.now() - unlockedAt < 250)) return;
      if (k === "escape" && useUI.getState().selectedEmployeeId) return useUI.getState().set({ selectedEmployeeId: null });
      if (k === "escape" || k === "v") return useUI.getState().set({ firstPerson: false });
      if (k === "e" || k === "enter") {
        if (!e.repeat) useFp.getState().set({ use: useFp.getState().use + 1 });
        return;
      }
      if (["w", "a", "s", "d", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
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

  // Look around. Desktop: click once and the mouse turns the view without holding (pointer lock);
  // a click then uses what's in the crosshair, Esc frees the cursor. Touch (or no lock): drag to look.
  useEffect(() => {
    const el = gl.domElement;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches;
    const locked = () => document.pointerLockElement === el;
    const turn = (dx: number, dy: number, k: number) => {
      look.current.yaw -= dx * k;
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - dy * k * 0.8, -1.1, 1.0);
    };
    let drag: { x: number; y: number; id: number } | null = null;
    const downP = (e: PointerEvent) => {
      if (locked()) {
        // click while looking around = use (same as E)
        if (e.button === 0 && !useUI.getState().dialog && !useFp.getState().game) useFp.getState().set({ use: useFp.getState().use + 1 });
        return;
      }
      if (!coarse && e.pointerType === "mouse" && e.button === 0 && el.requestPointerLock) {
        try {
          const r = el.requestPointerLock() as unknown as Promise<void> | undefined;
          r?.catch?.(() => {});
        } catch {}
      }
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    };
    const move = (e: PointerEvent) => {
      if (locked()) return turn(e.movementX, e.movementY, 0.0024);
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      turn(dx, dy, 0.0045);
    };
    const upP = (e: PointerEvent) => drag?.id === e.pointerId && (drag = null);
    const change = () => {
      drag = null;
      if (!locked()) unlockedAt = Date.now();
      useFp.getState().set({ locked: locked() });
    };
    el.addEventListener("pointerdown", downP);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", upP);
    document.addEventListener("pointerlockchange", change);
    return () => {
      el.removeEventListener("pointerdown", downP);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", upP);
      document.removeEventListener("pointerlockchange", change);
      if (locked()) document.exitPointerLock();
      useFp.getState().set({ locked: false });
    };
  }, [gl]);

  useFrame((_, dt) => {
    const c = cam.current;
    if (!c) return;
    const sim = getSim();
    const me = sim.agents.get(CEO_ID);
    if (!me) return;
    const fp = useFp.getState();
    const s = st.current;
    const k = keys.current;
    const d = Math.min(dt, 0.05);
    const busy = !!useUI.getState().dialog || !!fp.game;
    if (busy) k.clear();
    if ((busy || useUI.getState().selectedEmployeeId) && fp.locked) document.exitPointerLock();
    if (k.has("arrowleft")) look.current.yaw += TURN * d;
    if (k.has("arrowright")) look.current.yaw -= TURN * d;
    const yaw = look.current.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);

    // movement: keys + on-screen joystick
    let mx = 0;
    let mz = 0;
    if (k.has("w") || k.has("arrowup")) (mx += fx), (mz += fz);
    if (k.has("s") || k.has("arrowdown")) (mx -= fx), (mz -= fz);
    if (k.has("d")) (mx += -fz), (mz += fx);
    if (k.has("a")) (mx -= -fz), (mz -= fx);
    if (!busy && (fp.joy.x || fp.joy.y)) {
      mx += fx * fp.joy.y - fz * fp.joy.x;
      mz += fz * fp.joy.y + fx * fp.joy.x;
    }
    const len = Math.hypot(mx, mz);
    const running = k.has("shift") || Math.hypot(fp.joy.x, fp.joy.y) > 0.92;
    if (len > 0.05) {
      if (fp.sitting) fp.set({ sitting: null });
      const sp = (running ? RUN : WALK) * d * Math.min(1, len);
      sim.moveManual(CEO_ID, (mx / len) * sp, (mz / len) * sp, Math.atan2(mx, mz));
    } else if (me.pose === "walk") me.pose = "stand";

    // sounds: footsteps while walking, keyboards near busy desks
    const sounds = useOffice.getState().settings.sounds;
    if (sounds) {
      if (me.pose === "walk") {
        s.step -= d;
        if (s.step <= 0) {
          playSound("step", true);
          s.step = running ? 0.3 : 0.45;
        }
      }
      s.keysClock -= d;
      if (s.keysClock <= 0) {
        s.keysClock = 1.4 + Math.random();
        for (const a of sim.agents.values())
          if (!a.isCEO && a.pose === "sit" && a.working && Math.hypot(a.x - me.x, a.z - me.z) < 3) {
            playSound("keys", true);
            break;
          }
      }
    }

    // what's in front of you (a few times a second)
    s.scan -= d;
    if (s.scan <= 0) {
      s.scan = 0.15;
      let t: FpTarget | null;
      if (fp.sitting || me.pose === "sit") t = { kind: "stand", verb: "stand up" };
      else {
        const names = new Map(useOffice.getState().employees.filter((e) => e.active).map((e) => [e.id, e.name]));
        t = findTarget({ x: me.x, z: me.z, fx, fz }, sim.agents.values(), names, useOffice.getState().furniture, sim.seats.values(), (id) => sim.isSeatFree(id, CEO_ID));
      }
      const prev = fp.target;
      if ((prev?.verb ?? "") + ((prev && "id" in prev && prev.id) || "") !== (t?.verb ?? "") + ((t && "id" in t && t.id) || "")) fp.set({ target: t });
      // staff smile when you stop in front of them for a moment
      if (t?.kind === "staff") {
        if (s.linger === t.id) s.lingerT += 0.15;
        else (s.linger = t.id), (s.lingerT = 0);
        const last = s.greeted.get(t.id) ?? 0;
        if (s.lingerT > 1.2 && Date.now() - last > 60_000) {
          s.greeted.set(t.id, Date.now());
          sim.wave(t.id);
          useMoments.getState().emote(t.id, ["🙂", "👋", "😄", "🫡"][Math.floor(Math.random() * 4)], 2600);
        }
      } else s.linger = "";
    }
    // E / Use button
    if (fp.use !== s.use) {
      s.use = fp.use;
      if (fp.target && !busy) useTarget(fp.target, look.current);
    }

    const seated = me.pose === "sit";
    const bob = me.pose === "walk" ? Math.sin(me.walkPhase * (running ? 15 : 11)) * 0.035 : 0;
    const eye = seated ? SEATED : EYE;
    c.position.set(me.x, c.position.y + (eye + bob - c.position.y) * Math.min(1, d * 10), me.z);
    c.rotation.set(look.current.pitch, yaw, 0, "YXZ");
    fpView.on = true;
    fpView.yaw = yaw;
  });

  return <PerspectiveCamera ref={cam} makeDefault fov={72} near={0.05} far={400} position={[0, EYE, 0]} />;
}
