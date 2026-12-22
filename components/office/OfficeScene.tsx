"use client";

import { CityMap, useCityMap } from "./CityMap";
import { ReplayDriver, useReplay } from "./Replay";
import { useWallTab, WALL_SCREENS } from "@/lib/office/wall-tab";
import { wallPanel, type WallFacts } from "@/lib/office/wall-screen";
import { Snapshot, TourRig } from "./Tour";
import { TvRig } from "./TvMode";
import { FirstPersonRig, furnitureAction } from "./FirstPerson";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useShallow } from "zustand/react/shallow";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, OrthographicCamera, Html } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useOffice } from "@/lib/store/office-store";
import { useWeather } from "@/lib/office/weather";
import { useUI } from "@/lib/store/ui-store";
import { CEO_ID } from "@/lib/data/seed";
import type { FurnitureItem, LightingMode, Room } from "@/lib/data/types";
import { CATALOG, sizeOf } from "@/lib/office/catalog";
import { CEO_DESK_ID, MEETING_TABLE_ID, OFFICE_D, OFFICE_W, ROOMS } from "@/lib/office/layout";
import { getSim } from "@/lib/office/runtime";
import { OfficeFx } from "./OfficeFx";
import { useOfficeFx, reducedMotion } from "@/lib/motion";

/** A number that steps towards its new value about 10 times (each step redraws a screen texture). */
function useSteppedValue(target: number, steps = 10, ms = 1200) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    const from = cur.current;
    if (from === target || reducedMotion()) {
      cur.current = target;
      setV(target);
      return;
    }
    let i = 0;
    const t = setInterval(() => {
      i++;
      const k = i / steps;
      const val = i >= steps ? target : Math.round(from + (target - from) * (1 - Math.pow(1 - k, 2)));
      cur.current = val;
      setV(val);
      if (i >= steps) clearInterval(t);
    }, ms / steps);
    return () => clearInterval(t);
  }, [target, steps, ms]);
  return v;
}
import { resolveLighting } from "@/lib/office/lighting";
import { departmentColor } from "@/lib/data/brand";
import { useLive } from "@/lib/integrations/client";
import { Building, RoomLabels, type Brand } from "./Building";
import { FurnitureVisual } from "./Furniture";
import { Character } from "./Character";
import { festiveTheme } from "@/lib/office/festive";
import { BirthdayDecor, FestiveDecor } from "./OfficeLife";
import { CampusLife } from "./CampusLife";
import { FURNITURE_ACTIONS } from "@/lib/office/fp-input";
import { Clouds, DioramaFx, Skyline } from "./Atmosphere";
import { CampusExtras } from "./CampusExtras";
import { Insights } from "./Insights";
import { Smoothness } from "./Smoothness";

// scratch vectors for the camera rig (no new objects every frame)
const UP = new THREE.Vector3(0, 1, 0);
const TMP = { fwd: new THREE.Vector3(), right: new THREE.Vector3(), move: new THREE.Vector3(), tgt: new THREE.Vector3(), off: new THREE.Vector3() };
import { lastMonth, topPerformers } from "@/lib/office/office-life";
import { shootMiniHoop } from "./FunFurniture";
import { QUALITY, graphicsLevel, resolveQuality, setGraphicsLevel } from "@/lib/office/quality";
import { useMoments } from "@/lib/office/moments";
import { translate } from "@/lib/i18n";
import { ceoMonitorTexture, logoScreenTexture, meetingTexture, perfScreenTexture, receptionTexture, wallTexture } from "./screens";
import { demoEcommerce } from "@/lib/data/demo";
import { framePlaceholder } from "./materials";

/** Display pieces that zoom the camera in when clicked. */
const SHOWCASE = new Set(["sneaker_wall", "showcase_cabinet", "ceo_cabinet", "jersey_frame", "aquarium"]);
const CENTER = new THREE.Vector3(OFFICE_W / 2, 0, OFFICE_D / 2);
const pressedKeys = new Set<string>();
// start view: looking in from the reception corner, road on the right, CEO suite at the back
const ISO_OFFSET = new THREE.Vector3(-30, 30, 26);

// ------------------------------------------------------------------ lighting
/** Current lighting mode, re-evaluated every minute when set to "auto". */
function useLightMode(mode: LightingMode) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (mode !== "auto") return;
    const t = setInterval(() => setTick((n) => n + 1), 60000);
    return () => clearInterval(t);
  }, [mode]);
  return useMemo(() => resolveLighting(mode), [mode, tick]); // eslint-disable-line react-hooks/exhaustive-deps
}

const SKY: Record<Exclude<LightingMode, "auto">, [string, string, string]> = {
  day: ["#78b1e8", "#b4d6f2", "#eef5fa"],
  evening: ["#34407e", "#c46f8a", "#f9b46c"],
  night: ["#020617", "#0b1a36", "#22335c"],
};

/** Three-stop sky gradient (top → middle → horizon), with stars at night. */
function skyTexture(top: string, mid: string, bottom: string, stars = false) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  if (stars) {
    g.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 70; i++) g.fillRect(Math.random() * 4, Math.random() * 300, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Overcast version of a sky colour (rainy KL afternoons). */
function overcast(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color("#8a94a3"), amt);
  return `#${c.getHexString()}`;
}

/** Rain over the office and street when it's raining in Kuala Lumpur right now. */
function Rain() {
  const raining = useWeather((s) => !!s.w?.raining);
  const storm = useWeather((s) => !!s.w?.storm);
  const N = storm ? 2600 : 1600;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = -20 + Math.random() * (OFFICE_W + 60);
      const z = -15 + Math.random() * (OFFICE_D + 45);
      const y = Math.random() * 24;
      p.set([x, y, z, x - 0.05, y - 0.7, z], i * 6);
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, [N]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((_, dt) => {
    if (!raining) return;
    const a = geo.getAttribute("position") as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const fall = Math.min(dt, 0.05) * (storm ? 30 : 22);
    for (let i = 0; i < N; i++) {
      const o = i * 6;
      arr[o + 1] -= fall;
      arr[o + 4] -= fall;
      if (arr[o + 4] < 0) {
        const y = 20 + Math.random() * 4;
        arr[o + 1] = y;
        arr[o + 4] = y - 0.7;
      }
    }
    a.needsUpdate = true;
  });
  if (!raining) return null;
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#c7d7ea" transparent opacity={0.45} depthWrite={false} />
    </lineSegments>
  );
}

function Lighting({ lm }: { lm: Exclude<LightingMode, "auto"> }) {
  const { scene } = useThree();
  const cloudy = useWeather((s) => !!s.w?.cloudy);
  const raining = useWeather((s) => !!s.w?.raining);
  useEffect(() => {
    const [top, mid, bottom] = SKY[lm];
    const amt = raining ? 0.55 : cloudy ? 0.3 : 0;
    const oc = (c: string) => (amt && lm !== "night" ? overcast(c, amt) : c);
    const tex = skyTexture(oc(top), oc(mid), oc(bottom), lm === "night" && !amt);
    scene.background = tex;
    return () => tex.dispose();
  }, [lm, scene, cloudy, raining]);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    if (sunRef.current) {
      sunRef.current.target.position.copy(CENTER);
      sunRef.current.target.updateMatrixWorld();
    }
  }, [lm]);
  const cfg = {
    day: { hemi: 1.15, sky: "#eaf4ff", ground: "#c8ced6", sun: 2.4, sunColor: "#fff7ec", sunPos: [4, 38, -14], lamps: 0 },
    evening: { hemi: 0.55, sky: "#ffd7b0", ground: "#6b5b4b", sun: 1.3, sunColor: "#ffb36b", sunPos: [-18, 14, 6], lamps: 9 },
    night: { hemi: 0.18, sky: "#5470a8", ground: "#111827", sun: 0.35, sunColor: "#9db4ff", sunPos: [10, 30, 30], lamps: 14 },
  }[lm];
  return (
    <>
      <hemisphereLight args={[cfg.sky, cfg.ground, cfg.hemi]} />
      <directionalLight
        ref={sunRef}
        position={[CENTER.x + cfg.sunPos[0], cfg.sunPos[1], CENTER.z + cfg.sunPos[2]]}
        intensity={cfg.sun}
        color={cfg.sunColor}
        castShadow
        shadow-mapSize={[QUALITY[graphicsLevel()].shadowMap, QUALITY[graphicsLevel()].shadowMap]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
      {cfg.lamps > 0 &&
        ROOMS.map((r) => (
          <pointLight
            key={r.id}
            position={[(r.x0 + r.x1) / 2, 2.6, (r.z0 + r.z1) / 2]}
            intensity={cfg.lamps * (r.id === "corridor" ? 0.7 : 1)}
            distance={Math.max(r.x1 - r.x0, r.z1 - r.z0) + 3}
            decay={1.2}
            color="#ffe2b8"
          />
        ))}
    </>
  );
}

// ------------------------------------------------------------------ camera
function CameraRig() {
  const controls = useThree((s) => s.controls) as unknown as OrbitControlsImpl | null;
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const cmd = useUI((s) => s.cameraCommand);
  const anim = useRef<{ fromT: THREE.Vector3; toT: THREE.Vector3; fromO: THREE.Vector3; toO: THREE.Vector3; fromZ: number; toZ: number; t: number; dur?: number } | null>(null);
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug")) Object.assign(window as unknown as Record<string, unknown>, { __ovCam: { camera, controls }, __ovGl: gl, __ovScene: scene });
  }, [camera, controls]);
  const fitZoom = () => Math.max(7, Math.min(size.width / (OFFICE_W + 8), size.height / (OFFICE_D + 12)));

  // start view: the CEO's saved view if there is one, else the default angle fitted to the screen
  const startView = useOffice((s) => s.settings.startView);
  const applied = useRef(false);
  const appliedKey = useRef<"saved" | "default" | null>(null);
  const startPose = () => {
    const v = useOffice.getState().settings.startView;
    return v
      ? { t: new THREE.Vector3(v.t[0], 0, v.t[1]), o: new THREE.Vector3(...v.o), z: THREE.MathUtils.clamp(v.z * fitZoom(), 6, 120) }
      : { t: CENTER.clone(), o: ISO_OFFSET.clone(), z: fitZoom() };
  };
  useEffect(() => {
    // once on load; and once more if the saved view arrives a moment later from the cloud
    if (!controls) return;
    const key = startView ? "saved" : "default";
    if (applied.current && (key === "default" || appliedKey.current === "saved")) return;
    const firstApply = !applied.current;
    applied.current = true;
    appliedKey.current = key;
    const p = startPose();
    // cinematic arrival (once per visit): start high above, turned away, zoomed out — then sweep down onto the office
    let intro = false;
    try {
      intro = firstApply && !sessionStorage.getItem("ov:intro") && !reducedMotion() && !new URLSearchParams(window.location.search).has("nointro");
      if (intro) sessionStorage.setItem("ov:intro", "1");
    } catch {}
    if (intro) {
      const fromO = p.o.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -1.1).setY(p.o.y * 2.4);
      const fromT = p.t.clone().add(new THREE.Vector3(18, 0, 26));
      controls.target.copy(fromT);
      camera.position.copy(fromT).add(fromO);
      camera.zoom = p.z * 0.3;
      camera.updateProjectionMatrix();
      controls.update();
      anim.current = { fromT, toT: p.t, fromO, toO: p.o, fromZ: p.z * 0.3, toZ: p.z, t: 0, dur: 4.2 };
      return;
    }
    controls.target.copy(p.t);
    camera.position.copy(p.t).add(p.o);
    camera.zoom = p.z;
    camera.updateProjectionMatrix();
    controls.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, startView]);

  useEffect(() => {
    if (!cmd || !controls) return;
    const target = controls.target.clone();
    const offset = camera.position.clone().sub(target);
    let toT = target.clone();
    let toO = offset.clone();
    let toZ = camera.zoom;
    if (cmd.kind === "rotate") toO = offset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (cmd.dir * Math.PI) / 2);
    if (cmd.kind === "zoom") toZ = THREE.MathUtils.clamp(camera.zoom * (cmd.dir > 0 ? 1.35 : 1 / 1.35), 2.5, 120);
    if (cmd.kind === "reset") {
      const p = startPose();
      toT = p.t;
      toO = p.o;
      toZ = p.z;
    }
    if (cmd.kind === "save") {
      const o = offset;
      useOffice.getState().updateSettings({
        startView: { t: [+target.x.toFixed(2), +target.z.toFixed(2)], o: [+o.x.toFixed(2), +o.y.toFixed(2), +o.z.toFixed(2)], z: +(camera.zoom / fitZoom()).toFixed(3) },
      });
      useUI.getState().toast("success", "Saved — OfficeVerse will open with this view (also on your other devices)");
      return;
    }
    if (cmd.kind === "focus") {
      toT = new THREE.Vector3(cmd.x, 0, cmd.z);
      toZ = cmd.zoom ?? Math.max(camera.zoom, 38);
    }
    anim.current = { fromT: target, toT, fromO: offset, toO, fromZ: camera.zoom, toZ, t: 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cmd]);

  // keyboard: Q/E rotate, +/- zoom, WASD/arrows pan
  useEffect(() => {
    const keys = pressedKeys;
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const ui = useUI.getState();
      if ((e.key === "v" || e.key === "V") && !ui.dialog) ui.set({ firstPerson: true, tour: false, mode: "live", selectedFurnitureId: null });
      else if (e.key === "q" || e.key === "Q") ui.camera({ kind: "rotate", dir: -1 });
      else if (e.key === "e" || e.key === "E") ui.camera({ kind: "rotate", dir: 1 });
      else if (e.key === "+" || e.key === "=") ui.camera({ kind: "zoom", dir: 1 });
      else if (e.key === "-") ui.camera({ kind: "zoom", dir: -1 });
      else keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    const blur = () => keys.clear();
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // `?debug=1` exposes the simulation + a projector for automated UI tests
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("debug")) return;
    const w = window as unknown as Record<string, unknown>;
    w.__ovSim = getSim();
    w.__ovLive = useLive;
    w.__ovUI = useUI;
    w.__ovWeather = useWeather;
    w.__ovMoments = useMoments;
    w.__ovFx = useOfficeFx;
    w.__ovOffice = useOffice;
    w.__ovProject = (x: number, y: number, z: number) => {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
    };
  }, [camera, size]);

  useFrame((_, dt) => {
    if (!controls) return;
    const keys = pressedKeys;
    if (keys.size) {
      const fwd = camera.getWorldDirection(TMP.fwd);
      fwd.y = 0;
      fwd.normalize();
      const right = TMP.right.crossVectors(fwd, UP);
      const move = TMP.move.set(0, 0, 0);
      if (keys.has("w") || keys.has("arrowup")) move.add(fwd);
      if (keys.has("s") || keys.has("arrowdown")) move.sub(fwd);
      if (keys.has("d") || keys.has("arrowright")) move.add(right);
      if (keys.has("a") || keys.has("arrowleft")) move.sub(right);
      if (move.lengthSq()) {
        move.normalize().multiplyScalar((dt * 600) / camera.zoom);
        controls.target.add(move);
        camera.position.add(move);
        controls.update();
      }
    }
    const a = anim.current;
    if (!a) return;
    a.t = Math.min(1, a.t + dt / (a.dur ?? 0.55));
    const k = a.dur ? (a.t < 0.5 ? 4 * a.t * a.t * a.t : 1 - Math.pow(-2 * a.t + 2, 3) / 2) : 1 - Math.pow(1 - a.t, 3);
    const tgt = TMP.tgt.copy(a.fromT).lerp(a.toT, k);
    // rotate offset spherically (slerp around Y) for nice orbits
    const fromAng = Math.atan2(a.fromO.x, a.fromO.z);
    let toAng = Math.atan2(a.toO.x, a.toO.z);
    while (toAng - fromAng > Math.PI) toAng -= Math.PI * 2;
    while (toAng - fromAng < -Math.PI) toAng += Math.PI * 2;
    const ang = fromAng + (toAng - fromAng) * k;
    const flat = THREE.MathUtils.lerp(Math.hypot(a.fromO.x, a.fromO.z), Math.hypot(a.toO.x, a.toO.z), k);
    const y = THREE.MathUtils.lerp(a.fromO.y, a.toO.y, k);
    const off = TMP.off.set(Math.sin(ang) * flat, y, Math.cos(ang) * flat);
    controls.target.copy(tgt);
    camera.position.copy(tgt).add(off);
    camera.zoom = THREE.MathUtils.lerp(a.fromZ, a.toZ, k);
    camera.updateProjectionMatrix();
    controls.update();
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

// ------------------------------------------------------------------ furniture
function useTextureFromUrl(url: string | null) {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) {
      setTex(null);
      return;
    }
    let disposed = false;
    new THREE.TextureLoader().load(url, (t) => {
      if (disposed) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      setTex(t);
    });
    return () => {
      disposed = true;
    };
  }, [url]);
  return tex;
}

/** Room → brand (department name + company colour, or a fixed colour for shared departments). */
function useBrands(): Record<string, Brand | undefined> {
  const departments = useOffice((s) => s.departments);
  const companies = useOffice((s) => s.companies);
  return useMemo(() => {
    const out: Record<string, Brand | undefined> = {};
    for (const r of ROOMS) {
      const dept = departments.find((d) => d.id === r.departmentId);
      if (!dept || !dept.active) continue;
      const color = departmentColor(dept, companies);
      out[r.id] = { name: r.id === "ceo" ? "CEO Suite" : dept.name, color };
    }
    return out;
  }, [departments, companies]);
}

/** Loads an image element (for drawing into canvas textures). */
function useTextureImage(url: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) return setImg(null);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
  }, [url]);
  return img;
}

function FurnitureLayer({ night, brands }: { night: boolean; brands: Record<string, Brand | undefined> }) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const furniture = useOffice((s) => s.furniture);
  const settings = useOffice(useShallow((s) => ({ photoFrames: s.settings.photoFrames, demoMode: s.settings.demoMode, logoUrl: s.settings.logoUrl })));
  const companies = useOffice((s) => s.companies);
  const liveMeeting = useOffice((s) => s.meetings.find((m) => m.status === "in_progress")?.topic ?? null);
  const mode = useUI((s) => s.mode);
  const selectedId = useUI((s) => s.selectedFurnitureId);
  const drag = useUI((s) => s.furnitureDrag);

  const f0 = useTextureFromUrl(settings.photoFrames[0] ?? null);
  const f1 = useTextureFromUrl(settings.photoFrames[1] ?? null);
  const f2 = useTextureFromUrl(settings.photoFrames[2] ?? null);
  // empty frames show a picture (landscape, sunset, flowers) instead of a blank screen
  const placeholders = useMemo(() => [0, 1, 2].map((i) => framePlaceholder(i)), []);
  const frames = useMemo(() => [f0 ?? placeholders[0], f1 ?? placeholders[1], f2 ?? placeholders[2]], [f0, f1, f2, placeholders]);

  const liveSummary = useLive((x) => x.summary);
  // the sales screen counts up to the new revenue in a few steps, and flashes for a big order
  const tvRev = useSteppedValue(liveSummary?.today.revenue ?? 0);
  const tvFlashAt = useOfficeFx((x) => x.tvFlashAt);
  const [tvFlash, setTvFlash] = useState(false);
  useEffect(() => {
    if (!tvFlashAt) return;
    setTvFlash(true);
    const t = setTimeout(() => setTvFlash(false), 2600);
    return () => clearTimeout(t);
  }, [tvFlashAt]);
  const shopName = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.name ?? "Your shop");
  const perfTex = useMemo(() => perfScreenTexture(settings.demoMode, liveSummary, { revenue: tvRev, flash: tvFlash, shop: shopName }), [settings.demoMode, liveSummary, tvRev, tvFlash, shopName]);
  // the CEO's own monitor: same data, redrawn every 30 s so the clock moves
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ceoTex = useMemo(() => ceoMonitorTexture(settings.demoMode, liveSummary), [settings.demoMode, liveSummary, tick]);
  useEffect(() => () => ceoTex.dispose(), [ceoTex]);
  // your uploaded logo, or the OfficeVerse app icon
  const logo = useTextureImage(settings.logoUrl || "/icon-512.png?v=2");
  const recTex = useMemo(() => receptionTexture(companies, logo), [companies, logo]);
  // the receptionist's own monitor shows the logo as a screensaver
  const deskTex = useMemo(() => logoScreenTexture(logo), [logo]);
  useEffect(() => () => deskTex.dispose(), [deskTex]);
  const meetTex = useMemo(() => meetingTexture(liveMeeting), [liveMeeting]);
  // live wall dashboards (boardroom when no meeting is on, finance)
  const wallTabs = useWallTab((s) => s.tabs);
  const target = useOffice((s) => s.settings.salesTarget);
  const staffNow = useOffice((s) => s.employees);
  const approvalsN = useOffice((s) => s.approvals.filter((a) => a.status === "pending").length);
  const wallFacts = useMemo<WallFacts>(() => {
    const e = !liveSummary && settings.demoMode ? demoEcommerce() : null;
    const active = staffNow.filter((x) => x.active);
    return {
      days: liveSummary ? liveSummary.days.slice(-14).map((d) => d.revenue) : e ? e.days.slice(-14).map((d) => d.shopee + d.lazada) : [],
      today: liveSummary?.today.revenue ?? (e ? e.today.shopee + e.today.lazada : 0),
      orders: liveSummary?.today.orders ?? null,
      mtd: liveSummary?.monthToDate.revenue ?? e?.mtd ?? 0,
      target,
      toShip: liveSummary?.toPack.total ?? (e ? e.parcels.shopee + e.parcels.lazada : 0),
      urgent: liveSummary?.toPack.urgent ?? 0,
      adsBalance: liveSummary?.ads.shopee?.balance ?? null,
      adsToday: null,
      working: active.filter((x) => x.status === "working" || x.status === "in_meeting").length,
      staff: active.length,
      approvals: approvalsN,
    };
  }, [liveSummary, settings.demoMode, target, staffNow, approvalsN]);
  const wallTexs = useMemo(() => {
    const m: Record<string, THREE.Texture> = {};
    for (const id of WALL_SCREENS) {
      const tab = wallTabs[id] ?? (id === "fin-chart" ? "sales" : "orders");
      m[id] = wallTexture(tab, wallPanel(tab, wallFacts));
    }
    return m;
  }, [wallTabs, wallFacts]);
  useEffect(() => () => Object.values(wallTexs).forEach((t) => t.dispose()), [wallTexs]);
  useEffect(() => () => perfTex.dispose(), [perfTex]);
  useEffect(() => () => recTex.dispose(), [recTex]);
  useEffect(() => () => meetTex.dispose(), [meetTex]);

  const onDown = (item: FurnitureItem) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    const ui = useUI.getState();
    if (ui.mode !== "build") return;
    e.stopPropagation();
    if (!CATALOG[item.type].movable) return;
    ui.set({
      selectedFurnitureId: item.id,
      draggingFurniture: true,
      furnitureDrag: { id: item.id, x: item.x, z: item.z, dx: item.x - e.point.x, dz: item.z - e.point.z },
    });
  };

  const onClick = (item: FurnitureItem) => (e: ThreeEvent<MouseEvent>) => {
    const ui = useUI.getState();
    if (ui.mode !== "live" || e.delta > 6) return;
    if (item.id === CEO_DESK_ID || item.type === "perf_screen") {
      e.stopPropagation();
      getSim().goToSeat(CEO_ID, CEO_DESK_ID, "desk");
      ui.set({ dialog: "dashboard", selectedEmployeeId: null });
    } else if (item.type === "mini_hoop") {
      e.stopPropagation();
      shootMiniHoop();
      ui.toast("success", ["Swish! 🏀", "Nothing but net! 🏀", "And one! 🏀", "Buzzer beater! ⏱️"][Math.floor(Math.random() * 4)]);
    } else if (SHOWCASE.has(item.type)) {
      e.stopPropagation();
      ui.set({ cameraCommand: { kind: "focus", x: item.x, z: item.z, n: Date.now() } });
    } else if (item.id === MEETING_TABLE_ID) {
      e.stopPropagation();
      const live = useOffice.getState().meetings.find((m) => m.status === "in_progress");
      if (!live) ui.set({ dialog: "meeting-call" });
    } else if (FURNITURE_ACTIONS[item.type]) {
      e.stopPropagation();
      furnitureAction(item.type, item.id);
    }
  };

  return (
    <group>
      {furniture.map((item) => {
        const d = drag && drag.id === item.id ? drag : null;
        const x = d ? d.x : item.x;
        const z = d ? d.z : item.z;
        const tex = item.type === "perf_screen" ? perfTex : item.type === "exec_desk" ? ceoTex : item.id === "rec-logo" ? recTex : item.type === "reception_desk" ? deskTex : item.id === "meet-screen" ? (liveMeeting ? meetTex : wallTexs[item.id]) : WALL_SCREENS.has(item.id) ? wallTexs[item.id] : null;
        const interactive = item.id === CEO_DESK_ID || item.type === "perf_screen" || item.id === MEETING_TABLE_ID || item.type === "mini_hoop" || SHOWCASE.has(item.type) || !!FURNITURE_ACTIONS[item.type] || mode === "build";
        const [w, dd] = sizeOf(item);
        return (
          <group
            key={item.id}
            position={[x, 0, z]}
            rotation={[0, item.rot, 0]}
            onPointerDown={interactive ? onDown(item) : undefined}
            onClick={interactive ? onClick(item) : undefined}
            onPointerOver={
              interactive
                ? (e) => {
                    e.stopPropagation();
                    document.body.style.cursor = "pointer";
                    setHoverId(item.id);
                  }
                : undefined
            }
            onPointerOut={
              interactive
                ? () => {
                    document.body.style.cursor = "";
                    setHoverId((h) => (h === item.id ? null : h));
                  }
                : undefined
            }
          >
            <FurnitureVisual item={item} frames={frames} screenTex={tex} night={night} brand={item.type === "standee" ? brands[item.roomId] : undefined} />
            {mode === "live" && hoverId === item.id && (
              <>
                <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[w + 0.5, dd + 0.5]} />
                  <meshBasicMaterial color="#fbbf24" transparent opacity={0.35} depthWrite={false} toneMapped={false} />
                </mesh>
                {FURNITURE_ACTIONS[item.type] && (
                  <Html center position={[0, 1.9, 0]} style={{ pointerEvents: "none" }} zIndexRange={[30, 0]}>
                    <div className="ov-pop whitespace-nowrap rounded-full bg-[#0f172a]/85 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg" style={{ animationDuration: "0.2s" }}>
                      Click to {FURNITURE_ACTIONS[item.type]}
                    </div>
                  </Html>
                )}
              </>
            )}
            {mode === "build" && (
              <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[w + 0.08, dd + 0.08]} />
                <meshBasicMaterial color={selectedId === item.id ? "#f59e0b" : "#38bdf8"} transparent opacity={selectedId === item.id ? 0.45 : 0.12} depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

// ------------------------------------------------------------------ agents
const pending: { id: string | null; x: number; y: number } = { id: null, x: 0, y: 0 };

function Agents() {
  const employees = useOffice((s) => s.employees);
  const ceoName = useOffice((s) => s.settings.ceoName);
  const ceoLook = useOffice((s) => s.settings.ceoAppearance);
  const ceoPhoto = useOffice((s) => s.settings.staffPhotos?.ceo);
  const showTags = useOffice((s) => s.settings.showNameTags);
  const showBubbles = useOffice((s) => s.settings.showBubbles);
  const selected = useUI((s) => s.selectedEmployeeId);
  const hovered = useUI((s) => s.hoveredId);
  const held = useUI((s) => s.heldId);
  const mode = useUI((s) => s.mode);
  const departments = useOffice((s) => s.departments);
  const companies = useOffice((s) => s.companies);
  const lanyardOf = (deptId: string) => departmentColor(departments.find((d) => d.id === deptId), companies);
  const chibi = useOffice((s) => s.settings.chibi ?? true);
  const festiveOn = useOffice((s) => s.settings.festiveOutfits ?? true);
  // today's festive outfit (?theme=raya|cny|deepavali previews one)
  const theme = useMemo(() => {
    if (!festiveOn) return null;
    const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("theme") : null;
    if (q === "raya" || q === "cny" || q === "deepavali") return q;
    return festiveTheme();
  }, [festiveOn]);

  useFrame((_, dt) => {
    if (!useReplay.getState().on) getSim().update(dt);
  });

  // turn a press-and-move on an employee into a pick-up
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!pending.id || useUI.getState().heldId) return;
      if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 8) {
        getSim().pickUp(pending.id);
        useUI.getState().set({ heldId: pending.id, selectedEmployeeId: pending.id });
        document.body.style.cursor = "grabbing";
      }
    };
    const up = () => {
      pending.id = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []);

  const active = employees.filter((e) => e.active);
  // name tags: photos, current task, last month's top 3, team uniforms
  const photos = useOffice((s) => s.settings.staffPhotos);
  const uniforms = useOffice((s) => s.settings.uniforms ?? true);
  const tasks = useOffice((s) => s.tasks);
  const chats = useOffice((s) => s.chatMessages);
  const running = useMemo(() => {
    const m = new Map<string, string>();
    for (const t of tasks) if (t.status === "running") m.set(t.employeeId, t.title);
    return m;
  }, [tasks]);
  const top = useMemo(() => topPerformers(employees, tasks, chats, lastMonth()), [employees, tasks, chats]);
  return (
    <group>
      <Character
        id={CEO_ID}
        name={`${ceoName} (You)`}
        appearance={ceoLook}
        photo={ceoPhoto ?? null}
        chibi={chibi}
        theme={theme}
        isCEO
        hovered={hovered === CEO_ID}
        showTag={showTags}
        onHover={(on) => useUI.getState().set({ hoveredId: on ? CEO_ID : null })}
      />
      {active.map((e) => (
        <Character
          key={e.id}
          id={e.id}
          name={e.name}
          title={e.title}
          appearance={e.appearance}
          status={e.status}
          role={e.id}
          lanyard={lanyardOf(e.departmentId)}
          dept={e.departmentId}
          uniforms={uniforms}
          task={running.get(e.id) ?? null}
          star={top.indexOf(e.id) + 1 || undefined}
          photo={photos?.[e.id] ?? null}
          chibi={chibi}
          theme={theme}
          gender={e.gender}
          selected={selected === e.id}
          hovered={hovered === e.id}
          showTag={showTags}
          showBubble={showBubbles}
          dimmed={held === e.id}
          onHover={(on) => {
            useUI.getState().set({ hoveredId: on ? e.id : null });
            document.body.style.cursor = on ? "pointer" : "";
          }}
          onPointerDown={(ev) => {
            if (ev.button !== 0 || mode !== "live") return;
            ev.stopPropagation();
            pending.id = e.id;
            pending.x = ev.nativeEvent.clientX;
            pending.y = ev.nativeEvent.clientY;
          }}
          onClick={(ev) => {
            ev.stopPropagation();
            if (ev.delta > 6 || useUI.getState().heldId) return;
            useUI.getState().set({ selectedEmployeeId: e.id, selectedFurnitureId: null });
            getSim().wave(e.id);
          }}
        />
      ))}
    </group>
  );
}

// ------------------------------------------------------------------ ground interaction
/** Click ripples on the floor (shared with ClickRipples). */
const ripples: { x: number; z: number; at: number }[] = [];
function ClickRipples() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    const grp = g.current;
    if (!grp) return;
    const now = performance.now();
    while (ripples.length && now - ripples[0].at > 700) ripples.shift();
    grp.children.forEach((m, i) => {
      const r = ripples[ripples.length - 1 - Math.floor(i / 2)];
      if (!r) return void (m.visible = false);
      const k = (now - r.at) / 700 - (i % 2) * 0.18;
      m.visible = k > 0 && k < 1;
      m.position.set(r.x, 0.05, r.z);
      m.scale.setScalar(0.2 + k * 1.1);
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8;
    });
  });
  return (
    <group ref={g}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
          <ringGeometry args={[0.8, 1, 32]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.8} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function InteractionPlane() {
  const lastPoint = useRef(new THREE.Vector3());
  const moveFurniture = useOffice((s) => s.moveFurniture);

  useEffect(() => {
    const up = () => {
      const ui = useUI.getState();
      if (ui.heldId) {
        const id = ui.heldId;
        getSim().drop(id, lastPoint.current.x, lastPoint.current.z);
        ui.set({ heldId: null });
        document.body.style.cursor = "";
        const emp = useOffice.getState().employees.find((e) => e.id === id);
        if (emp) useOffice.getState().logActivity(id, `CEO moved ${emp.name}`);
      }
      if (ui.draggingFurniture && ui.furnitureDrag) {
        const d = ui.furnitureDrag;
        const item = useOffice.getState().furniture.find((f) => f.id === d.id);
        if (item && (Math.abs(item.x - d.x) > 0.01 || Math.abs(item.z - d.z) > 0.01)) moveFurniture(d.id, d.x, d.z, item.rot);
        ui.set({ draggingFurniture: false, furnitureDrag: null });
      }
    };
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, [moveFurniture]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[OFFICE_W / 2, 0.01, OFFICE_D / 2]}
      onPointerMove={(e) => {
        lastPoint.current.copy(e.point);
        const ui = useUI.getState();
        if (ui.heldId) getSim().moveHeld(ui.heldId, e.point.x, e.point.z);
        if (ui.draggingFurniture && ui.furnitureDrag) {
          const d = ui.furnitureDrag;
          const snap = (v: number) => Math.round(v * 4) / 4;
          ui.set({
            furnitureDrag: {
              ...d,
              x: THREE.MathUtils.clamp(snap(e.point.x + d.dx), 0.3, OFFICE_W - 0.3),
              z: THREE.MathUtils.clamp(snap(e.point.z + d.dz), 0.3, OFFICE_D - 0.3),
            },
          });
        }
      }}
      onClick={(e) => {
        const ui = useUI.getState();
        if (e.delta > 6 || ui.heldId) return;
        if (ui.mode === "build") {
          ui.set({ selectedFurnitureId: null });
          return;
        }
        if (e.point.x < 0 || e.point.x > OFFICE_W || e.point.z < 0 || e.point.z > OFFICE_D) return;
        getSim().goToPoint(CEO_ID, e.point.x, e.point.z, "free");
        ui.set({ selectedEmployeeId: null });
        ripples.push({ x: e.point.x, z: e.point.z, at: performance.now() });
      }}
    >
      <planeGeometry args={[OFFICE_W + 12, OFFICE_D + 12]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

// ------------------------------------------------------------------ root
function Labels() {
  const lang = useOffice((s) => s.settings.language);
  const departments = useOffice((s) => s.departments);
  const companies = useOffice((s) => s.companies);
  const camera = useUI((s) => s.camera);
  const labels = useMemo(
    () =>
      ROOMS.filter((r) => r.id !== "corridor").map((room) => {
        const dept = departments.find((d) => d.id === room.departmentId);
        const co = companies.find((c) => c.id === dept?.companyId);
        const raw = room.id === "ceo" ? "CEO Suite" : dept ? (dept.active ? dept.name : !co || !co.active ? "Spare room" : `${dept.name} (inactive)`) : room.name;
        const text = translate(lang, raw);
        return { room, text, color: co?.color };
      }),
    [departments, companies, lang],
  );
  return <RoomLabels labels={labels} onFocus={(r: Room) => camera({ kind: "focus", x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 })} />;
}

export default function OfficeScene() {
  // only the settings the scene uses: other settings changes (stats, achievements…) mustn't redraw the whole office
  const settings = useOffice(
    useShallow((s) => ({
      accentColor: s.settings.accentColor,
      floorWood: s.settings.floorWood,
      graphics: s.settings.graphics,
      lighting: s.settings.lighting,
      officeStyle: s.settings.officeStyle,
      wallColor: s.settings.wallColor,
      walls: s.settings.walls,
    })),
  );
  const held = useUI((s) => s.heldId);
  const dragging = useUI((s) => s.draggingFurniture);
  const firstPerson = useUI((s) => s.firstPerson);
  const tour = useUI((s) => s.tour);
  const tv = useUI((s) => s.tv);
  const mapOn = useCityMap((s) => s.on);
  const rotateSelected = useOffice((s) => s.moveFurniture);
  const lm = useLightMode(settings.lighting);
  const night = lm !== "day";
  const brands = useBrands();
  // graphics quality, and pause drawing while a window covers the office (that's what made everything lag)
  const level = useMemo(() => resolveQuality(settings.graphics), [settings.graphics]);
  setGraphicsLevel(level);
  const q = QUALITY[level];
  const covered = useUI((s) => !!s.dialog);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);

  // R rotates the selected furniture in build mode; Esc clears selection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
      const ui = useUI.getState();
      if (e.key === "Escape") ui.set({ selectedEmployeeId: null, selectedFurnitureId: null, notificationsOpen: false });
      if ((e.key === "r" || e.key === "R") && ui.mode === "build" && ui.selectedFurnitureId) {
        const f = useOffice.getState().furniture.find((x) => x.id === ui.selectedFurnitureId);
        if (f) rotateSelected(f.id, f.x, f.z, (f.rot + Math.PI / 2) % (Math.PI * 2));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rotateSelected]);

  // where the controls aim: a stable value (a new array every render would keep snapping the view back)
  const sv = useOffice((s) => s.settings.startView);
  const controlTarget = useMemo<[number, number, number]>(() => (sv ? [sv.t[0], 0, sv.t[1]] : [CENTER.x, 0, CENTER.z]), [sv]);

  return (
    <Canvas
      key={level}
      shadows={q.shadows}
      dpr={q.dpr}
      frameloop={covered || hidden ? "never" : "always"}
      gl={{ antialias: q.antialias, powerPreference: "high-performance" }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Smoothness dpr={q.dpr} />
      {firstPerson ? (
        <FirstPersonRig />
      ) : tour ? (
        <TourRig />
      ) : tv ? (
        <TvRig />
      ) : (
        <>
      <OrthographicCamera makeDefault position={CENTER.clone().add(ISO_OFFSET).toArray()} zoom={18} near={-200} far={400} />
      <OrbitControls
        makeDefault
        target={controlTarget}
        enabled={!held && !dragging}
        enableDamping
        dampingFactor={0.12}
        screenSpacePanning={false}
        minZoom={2.5}
        maxZoom={120}
        minPolarAngle={0.25}
        maxPolarAngle={1.25}
        mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
        touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
      />
      <CameraRig />
        </>
      )}
      <Lighting lm={lm} />
      <Clouds night={night} overview={!firstPerson && !tour && !tv} />
      <Skyline night={night} />
      <Rain />
      <Suspense fallback={null}>
        <Building walls={firstPerson || tour ? "full" : settings.walls} wallColor={settings.wallColor} accent={settings.accentColor} wood={settings.floorWood} night={night} brands={brands} officeStyle={settings.officeStyle} />
        <FurnitureLayer night={night} brands={brands} />
        <Agents />
        <FestiveDecor night={night} />
        <BirthdayDecor />
        <OfficeFx />
        <CampusLife night={night} />
        <CampusExtras night={night} />
        <Insights />
        <InteractionPlane />
        <ClickRipples />
        {!firstPerson && !tour && !tv && !mapOn && <Labels />}
        <Snapshot />
        <ReplayDriver />
      {!firstPerson && !tour && !tv && <CityMap />}
      <DioramaFx level={level} overview={!firstPerson && !tour} />
      </Suspense>
    </Canvas>
  );
}
