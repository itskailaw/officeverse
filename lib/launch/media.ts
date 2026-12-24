// Posters and a short promo video for a new product, drawn in the browser from the owner's own photo.

export interface MediaInput {
  photo: HTMLImageElement;
  product: string;
  tagline: string;
  points: string[];
  badge: string;
  price: number | null;
  shop: string;
  logo: HTMLImageElement | null;
  /** brand colour, e.g. "#0ea5e9" */
  color: string;
}

export type PosterStyle = "bold" | "clean" | "promo";
export const POSTER_STYLES: { id: PosterStyle; label: string }[] = [
  { id: "bold", label: "Bold" },
  { id: "clean", label: "Clean" },
  { id: "promo", label: "Promo" },
];
export const POSTER_SIZES = [
  { id: "square", label: "Listing cover 1:1", w: 1080, h: 1080 },
  { id: "story", label: "Story / TikTok 9:16", w: 1080, h: 1920 },
] as const;

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, bad) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => bad(new Error("Couldn't read that image."));
    i.src = src;
  });

const rm = (n: number) => `RM ${n.toFixed(2).replace(/\.00$/, "")}`;

function shade(hex: string, k: number) {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Draw the photo to fit a box (contain), with a soft shadow; zoom > 1 crops in. */
function drawPhoto(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, opts: { zoom?: number; dx?: number; radius?: number; shadow?: boolean } = {}) {
  const z = opts.zoom ?? 1;
  const k = Math.min(w / img.width, h / img.height) * z;
  const iw = img.width * k;
  const ih = img.height * k;
  g.save();
  if (opts.radius) {
    g.beginPath();
    g.roundRect(x, y, w, h, opts.radius);
    g.clip();
  }
  if (opts.shadow) {
    g.shadowColor = "rgba(0,0,0,0.35)";
    g.shadowBlur = 50;
    g.shadowOffsetY = 24;
  }
  g.drawImage(img, x + (w - iw) / 2 + (opts.dx ?? 0), y + (h - ih) / 2, iw, ih);
  g.restore();
}

/** Wrap text into lines that fit maxW; returns the lines. */
function wrap(g: CanvasRenderingContext2D, text: string, maxW: number, maxLines = 3) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, "…");
  }
  return lines;
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, o: { size: number; weight?: number; color: string; align?: CanvasTextAlign; maxW: number; lines?: number; lh?: number }) {
  g.font = `${o.weight ?? 800} ${o.size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.fillStyle = o.color;
  g.textAlign = o.align ?? "left";
  g.textBaseline = "top";
  const lines = wrap(g, s, o.maxW, o.lines ?? 3);
  lines.forEach((l, i) => g.fillText(l, x, y + i * o.size * (o.lh ?? 1.12)));
  return y + lines.length * o.size * (o.lh ?? 1.12);
}

function badgeAt(g: CanvasRenderingContext2D, label: string, cx: number, cy: number, r: number, color: string) {
  if (!label) return;
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.18);
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rr = i % 2 ? r * 0.86 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  g.font = `900 ${Math.round(r * (label.length > 6 ? 0.3 : 0.42))}px system-ui, sans-serif`;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  const ws = label.split(" ");
  ws.forEach((w, i) => g.fillText(w, 0, (i - (ws.length - 1) / 2) * r * 0.42));
  g.restore();
}

function footer(g: CanvasRenderingContext2D, m: MediaInput, W: number, y: number, color: string) {
  let x = 60;
  if (m.logo) {
    const s = 64;
    const k = Math.min(s / m.logo.width, s / m.logo.height);
    g.drawImage(m.logo, x, y + (s - m.logo.height * k) / 2, m.logo.width * k, m.logo.height * k);
    x += s + 18;
  }
  text(g, m.shop, x, y + 16, { size: 34, weight: 700, color, maxW: W - x - 60, lines: 1 });
}

/** Draw one poster onto a canvas of the given size. */
export function drawPoster(c: HTMLCanvasElement, style: PosterStyle, m: MediaInput, W: number, H: number) {
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const tall = H > W * 1.3;
  const pad = 60;
  if (style === "bold") {
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, shade(m.color, 0.15));
    bg.addColorStop(1, shade(m.color, -0.45));
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,255,255,0.12)";
    g.beginPath();
    g.arc(W * 0.5, tall ? H * 0.5 : H * 0.56, W * 0.42, 0, Math.PI * 2);
    g.fill();
    let y = text(g, m.tagline || m.product, pad, pad + (tall ? 80 : 0), { size: tall ? 104 : 86, color: "#fff", maxW: W - pad * 2, lines: 2 });
    text(g, m.product, pad, y + 14, { size: 40, weight: 600, color: "rgba(255,255,255,0.85)", maxW: W - pad * 2, lines: 1 });
    const ph = tall ? H * 0.46 : H * 0.5;
    drawPhoto(g, m.photo, pad, tall ? H * 0.3 : H * 0.3, W - pad * 2, ph, { shadow: true });
    y = tall ? H * 0.3 + ph + 40 : H - 210;
    if (tall)
      m.points.slice(0, 3).forEach((p, i) => text(g, `✓  ${p}`, pad, y + i * 64, { size: 44, weight: 700, color: "#fff", maxW: W - pad * 2, lines: 1 }));
    if (m.price != null) {
      g.fillStyle = "#facc15";
      g.beginPath();
      g.roundRect(W - pad - 330, H - (tall ? 300 : 190), 330, 110, 55);
      g.fill();
      text(g, rm(m.price), W - pad - 165, H - (tall ? 300 : 190) + 24, { size: 60, weight: 900, color: "#111827", align: "center", maxW: 300, lines: 1 });
    }
    footer(g, m, W, H - (tall ? 150 : 100), "#fff");
    badgeAt(g, m.badge, W - 140, tall ? H * 0.3 + 40 : H * 0.45, 95, "#ef4444");
  } else if (style === "clean") {
    g.fillStyle = "#f8fafc";
    g.fillRect(0, 0, W, H);
    g.fillStyle = shade(m.color, 0.82);
    g.beginPath();
    const box = tall ? H * 0.52 : H * 0.5;
    g.roundRect(pad, pad, W - pad * 2, box, 40);
    g.fill();
    drawPhoto(g, m.photo, pad + 30, pad + 30, W - pad * 2 - 60, box - 60);
    let y = box + pad + 36;
    y = text(g, m.product, pad, y, { size: tall ? 70 : 54, color: "#0f172a", maxW: W - pad * 2, lines: 2 });
    y = text(g, m.tagline, pad, y + 8, { size: tall ? 44 : 34, weight: 500, color: shade(m.color, -0.3), maxW: W - pad * 2, lines: 2 });
    const pts = m.points.slice(0, tall ? 4 : 2);
    pts.forEach((p, i) => text(g, `•  ${p}`, pad, y + 24 + i * (tall ? 62 : 46), { size: tall ? 40 : 30, weight: 600, color: "#334155", maxW: W - pad * 2 - (m.price != null && !tall ? 300 : 0), lines: 1 }));
    if (m.price != null) text(g, rm(m.price), W - pad, H - (tall ? 260 : 175), { size: tall ? 84 : 64, weight: 900, color: "#0f172a", align: "right", maxW: 420, lines: 1 });
    g.fillStyle = shade(m.color, 0);
    g.fillRect(0, H - 16, W, 16);
    footer(g, m, W, H - (tall ? 140 : 100), "#0f172a");
  } else {
    g.fillStyle = "#0b1020";
    g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, W * 0.7);
    glow.addColorStop(0, shade(m.color, 0.1));
    glow.addColorStop(1, "rgba(11,16,32,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#facc15";
    g.fillRect(0, tall ? 180 : 60, W, tall ? 120 : 96);
    text(g, (m.badge || "NEW ARRIVAL").toUpperCase(), W / 2, (tall ? 180 : 60) + (tall ? 22 : 16), { size: tall ? 76 : 62, weight: 900, color: "#111827", align: "center", maxW: W - 80, lines: 1 });
    const top = tall ? 360 : 190;
    const ph = tall ? H * 0.45 : H * 0.5;
    drawPhoto(g, m.photo, pad, top, W - pad * 2, ph, { shadow: true });
    let y = top + ph + 30;
    y = text(g, m.tagline || m.product, W / 2, y, { size: tall ? 80 : 58, color: "#fff", align: "center", maxW: W - pad * 2, lines: 2 });
    if (m.price != null) text(g, rm(m.price), W / 2, y + 10, { size: tall ? 110 : 76, weight: 900, color: "#facc15", align: "center", maxW: W - pad * 2, lines: 1 });
    footer(g, m, W, H - (tall ? 150 : 96), "rgba(255,255,255,0.9)");
  }
}

/** Formats this browser can record a video in, best first. */
export function videoFormat(): { mime: string; ext: "mp4" | "webm" } | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const [mime, ext] of [
    ["video/mp4;codecs=avc1", "mp4"],
    ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9", "webm"],
    ["video/webm", "webm"],
  ] as const)
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return null;
}

/** Scenes of the promo video: [start, end] seconds. */
export function videoScenes(points: string[]) {
  const pts = points.slice(0, 3);
  const out: { kind: "intro" | "point" | "outro"; text: string; t0: number; t1: number }[] = [{ kind: "intro", text: "", t0: 0, t1: 3 }];
  pts.forEach((p, i) => out.push({ kind: "point", text: p, t0: 3 + i * 2.2, t1: 3 + (i + 1) * 2.2 }));
  const t = 3 + pts.length * 2.2;
  out.push({ kind: "outro", text: "", t0: t, t1: t + 3.2 });
  return out;
}

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Draw one frame of the video at time t (seconds). */
export function drawVideoFrame(c: HTMLCanvasElement, m: MediaInput, t: number) {
  const W = c.width;
  const H = c.height;
  const g = c.getContext("2d")!;
  const scenes = videoScenes(m.points);
  const s = scenes.find((x) => t >= x.t0 && t < x.t1) ?? scenes[scenes.length - 1];
  const k = (t - s.t0) / (s.t1 - s.t0);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, shade(m.color, 0.1));
  bg.addColorStop(1, shade(m.color, -0.55));
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const pad = 44;
  if (s.kind === "intro") {
    drawPhoto(g, m.photo, pad, H * 0.18, W - pad * 2, H * 0.5, { zoom: 0.85 + 0.2 * ease(k), shadow: true });
    g.globalAlpha = ease(k * 2);
    text(g, m.tagline || m.product, W / 2, H * 0.72, { size: 64, color: "#fff", align: "center", maxW: W - pad * 2, lines: 2 });
    g.globalAlpha = 1;
    badgeAt(g, m.badge, W - 110, H * 0.2, 70 * ease(k * 3), "#ef4444");
  } else if (s.kind === "point") {
    const i = scenes.indexOf(s);
    drawPhoto(g, m.photo, pad, H * 0.12, W - pad * 2, H * 0.46, { zoom: 1.05 + 0.1 * k, dx: (i % 2 ? -1 : 1) * 40 * (k - 0.5), shadow: true, radius: 36 });
    const x = W / 2 + (1 - ease(k * 2.5)) * W;
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath();
    g.roundRect(x - (W - pad * 2) / 2, H * 0.66, W - pad * 2, 200, 32);
    g.fill();
    text(g, `✓ ${s.text}`, x, H * 0.66 + 50, { size: 54, color: "#0f172a", align: "center", maxW: W - pad * 4, lines: 2 });
  } else {
    drawPhoto(g, m.photo, pad + 60, H * 0.1, W - pad * 2 - 120, H * 0.36, { shadow: true });
    let y = text(g, m.product, W / 2, H * 0.5, { size: 54, color: "#fff", align: "center", maxW: W - pad * 2, lines: 2 });
    if (m.price != null) {
      const sc = 0.6 + 0.4 * ease(k * 3);
      g.save();
      g.translate(W / 2, y + 90);
      g.scale(sc, sc);
      g.fillStyle = "#facc15";
      g.beginPath();
      g.roundRect(-220, -70, 440, 140, 70);
      g.fill();
      text(g, rm(m.price), 0, -46, { size: 84, weight: 900, color: "#111827", align: "center", maxW: 420, lines: 1 });
      g.restore();
      y += 200;
    }
    g.globalAlpha = ease((k - 0.25) * 3);
    text(g, "Shop now", W / 2, y + 20, { size: 46, weight: 700, color: "#fff", align: "center", maxW: W, lines: 1 });
    g.globalAlpha = 1;
    footer(g, m, W, H - 120, "#fff");
  }
}

/** Record the promo video (720×1280, real time ≈ 12 s). */
export async function recordVideo(m: MediaInput, onProgress?: (p: number) => void): Promise<{ blob: Blob; ext: "mp4" | "webm" }> {
  const fmt = videoFormat();
  if (!fmt) throw new Error("This browser can't record video. Try Chrome or Safari.");
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 1280;
  const scenes = videoScenes(m.points);
  const total = scenes[scenes.length - 1].t1;
  drawVideoFrame(c, m, 0);
  const stream = c.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((ok) => (rec.onstop = () => ok()));
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((ok) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      drawVideoFrame(c, m, Math.min(t, total - 0.01));
      onProgress?.(Math.min(1, t / total));
      if (t >= total) return ok();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  return { blob: new Blob(chunks, { type: fmt.mime.split(";")[0] }), ext: fmt.ext };
}
