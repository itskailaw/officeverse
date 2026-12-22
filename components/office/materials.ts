"use client";

import * as THREE from "three";
import { QUALITY, graphicsLevel } from "@/lib/office/quality";

// Shared material cache — avoids creating hundreds of identical materials.
const cache = new Map<string, THREE.Material>();

export function mat(color: string, opts: { rough?: number; metal?: number; emissive?: string; ei?: number; opacity?: number } = {}) {
  const key = `${color}|${opts.rough ?? 0.7}|${opts.metal ?? 0}|${opts.emissive ?? ""}|${opts.ei ?? 0}|${opts.opacity ?? 1}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.7,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.ei ?? 0,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
      depthWrite: (opts.opacity ?? 1) >= 1,
    });
    cache.set(key, m);
  }
  return m;
}

export const PALETTE = {
  navy: "#1e3a5f",
  navyDark: "#13263f",
  white: "#f8fafc",
  grey: "#e2e8f0",
  midGrey: "#94a3b8",
  darkGrey: "#334155",
  wood: "#b07d4f",
  woodDark: "#7a5232",
  woodLight: "#d4a373",
  screen: "#0b1220",
  glass: "#bfdbfe",
  metal: "#cbd5e1",
  leaf: "#3f8f4f",
  leafDark: "#2f6f3c",
  pot: "#e7e5e4",
};

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

const texCache = new Map<string, THREE.Texture>();

function finish(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function plankTexture(base: string) {
  const key = `plank|${base}`;
  if (texCache.has(key)) return texCache.get(key)!;
  const [c, g] = canvas(256, 256);
  const col = new THREE.Color(base);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 96;
    for (let k = -1; k < 3; k++) {
      const shade = 0.88 + Math.random() * 0.2;
      g.fillStyle = `rgb(${(col.r * 255 * shade) | 0},${(col.g * 255 * shade) | 0},${(col.b * 255 * shade) | 0})`;
      g.fillRect(off + k * 128, row * 32, 128, 32);
      g.strokeStyle = "rgba(0,0,0,0.18)";
      g.lineWidth = 1.5;
      g.strokeRect(off + k * 128, row * 32, 128, 32);
    }
  }
  // grain
  g.globalAlpha = 0.07;
  for (let i = 0; i < 220; i++) {
    g.strokeStyle = Math.random() > 0.5 ? "#000" : "#fff";
    g.beginPath();
    const y = Math.random() * 256;
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + 3, 160, y - 3, 256, y);
    g.stroke();
  }
  const t = finish(c);
  texCache.set(key, t);
  return t;
}

export function carpetTexture(base: string) {
  const key = `carpet|${base}`;
  if (texCache.has(key)) return texCache.get(key)!;
  const [c, g] = canvas(128, 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  const img = g.getImageData(0, 0, 128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const t = finish(c);
  texCache.set(key, t);
  return t;
}

export function tileTexture(base: string, line = "rgba(100,116,139,0.25)") {
  const key = `tile|${base}`;
  if (texCache.has(key)) return texCache.get(key)!;
  const [c, g] = canvas(128, 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = line;
  g.lineWidth = 2;
  g.strokeRect(0, 0, 128, 128);
  const t = finish(c);
  texCache.set(key, t);
  return t;
}

export function makeScreenTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 1024, h = 576) {
  const [c, g] = canvas(w, h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- cel-shaded (toon) look for the staff ----------
let toonRamp: THREE.DataTexture | null = null;
function ramp() {
  if (!toonRamp) {
    // three soft bands: shadow, mid, lit
    const data = new Uint8Array([120, 120, 120, 255, 200, 200, 200, 255, 255, 255, 255, 255]);
    toonRamp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
    toonRamp.minFilter = THREE.NearestFilter;
    toonRamp.magFilter = THREE.NearestFilter;
    toonRamp.generateMipmaps = false;
    toonRamp.needsUpdate = true;
  }
  return toonRamp;
}
const toonCache = new Map<string, THREE.Material>();
/** Flat, cartoon-style shading with crisp light/shadow bands. */
export function toon(color: string, opts: { emissive?: string; ei?: number } = {}) {
  const key = `${color}|${opts.emissive ?? ""}|${opts.ei ?? 0}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: ramp(),
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.ei ?? 0,
    });
    toonCache.set(key, m);
  }
  return m;
}

/** Shared dark outline (inverted hull): a slightly larger back-face copy of a mesh. */
export const OUTLINE = new THREE.MeshBasicMaterial({ color: "#1b2333", side: THREE.BackSide });

// ---------- glossy vinyl-toy look for the staff ----------
const vinylCache = new Map<string, THREE.Material>();
/** Smooth, shiny "designer toy" plastic with a clear-coat highlight. */
export function vinyl(color: string, opts: { gloss?: number } = {}) {
  const hi = QUALITY[graphicsLevel()].gloss;
  const key = `${color}|${opts.gloss ?? 1}|${hi}`;
  let m = vinylCache.get(key);
  if (!m) {
    // lighter devices: a plain shiny material (no clear-coat pass) looks nearly the same and is much cheaper
    m = hi
      ? new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: opts.gloss ?? 1, clearcoatRoughness: 0.14 })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05 });
    vinylCache.set(key, m);
  }
  return m;
}

/** A picture for an empty photo frame: 0 mountains at dawn, 1 sunset over the sea, 2 flowers in a vase. */
export function framePlaceholder(i: number) {
  return makeScreenTexture(
    (g, W, H) => {
      const sky = g.createLinearGradient(0, 0, 0, H);
      if (i === 0) {
        sky.addColorStop(0, "#bfdbfe");
        sky.addColorStop(1, "#fef3c7");
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#fbbf24";
        g.beginPath();
        g.arc(W * 0.7, H * 0.32, W * 0.1, 0, Math.PI * 2);
        g.fill();
        const hill = (c: string, pts: [number, number][]) => {
          g.fillStyle = c;
          g.beginPath();
          g.moveTo(0, H);
          for (const [x, y] of pts) g.lineTo(W * x, H * y);
          g.lineTo(W, H);
          g.fill();
        };
        hill("#64748b", [[0, 0.62], [0.28, 0.36], [0.5, 0.58], [0.72, 0.4], [1, 0.6]]);
        hill("#15803d", [[0, 0.8], [0.35, 0.66], [0.7, 0.78], [1, 0.7]]);
      } else if (i === 1) {
        sky.addColorStop(0, "#7c3aed");
        sky.addColorStop(0.55, "#fb923c");
        sky.addColorStop(0.56, "#0e7490");
        sky.addColorStop(1, "#164e63");
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#fde68a";
        g.beginPath();
        g.arc(W * 0.5, H * 0.56, W * 0.14, Math.PI, 0);
        g.fill();
        g.fillStyle = "rgba(253,230,138,0.6)";
        for (let k = 0; k < 5; k++) g.fillRect(W * (0.38 + k * 0.01), H * (0.62 + k * 0.06), W * (0.24 - k * 0.02), 4);
      } else {
        g.fillStyle = "#f5efe6";
        g.fillRect(0, 0, W, H);
        g.fillStyle = "#94a3b8";
        g.fillRect(W * 0.4, H * 0.6, W * 0.2, H * 0.3);
        g.strokeStyle = "#166534";
        g.lineWidth = 6;
        for (const [x, y] of [[0.3, 0.3], [0.5, 0.2], [0.7, 0.32]]) {
          g.beginPath();
          g.moveTo(W * 0.5, H * 0.62);
          g.lineTo(W * x, H * y);
          g.stroke();
        }
        for (const [x, y, c] of [[0.3, 0.3, "#f472b6"], [0.5, 0.2, "#facc15"], [0.7, 0.32, "#f87171"]] as const) {
          g.fillStyle = c;
          for (let k = 0; k < 6; k++) {
            g.beginPath();
            g.arc(W * x + Math.cos((k * Math.PI) / 3) * W * 0.05, H * y + Math.sin((k * Math.PI) / 3) * W * 0.05, W * 0.045, 0, Math.PI * 2);
            g.fill();
          }
          g.fillStyle = "#fef3c7";
          g.beginPath();
          g.arc(W * x, H * y, W * 0.035, 0, Math.PI * 2);
          g.fill();
        }
      }
    },
    240,
    300,
  );
}
