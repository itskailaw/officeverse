"use client";

import { useEffect, useRef, useState } from "react";
import { useFp } from "@/lib/office/fp-input";
import { useUI } from "@/lib/store/ui-store";
import { useOffice } from "@/lib/store/office-store";
import { playSound } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Walk-mode overlay: crosshair, "E · talk to Farid" prompt, controls hint, and (on touch screens) a joystick + Use button. */
export function WalkHud({ touch }: { touch: boolean }) {
  const target = useFp((s) => s.target);
  const game = useFp((s) => s.game);
  const panelOpen = useUI((s) => !!s.selectedEmployeeId);
  const locked = useFp((s) => s.locked);
  const use = () => useFp.getState().set({ use: useFp.getState().use + 1 });
  return (
    <>
      <div className={cn("pointer-events-none absolute left-1/2 top-1/2 z-20 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 shadow transition-colors", target ? "border-[#6ee7b7] bg-[#6ee7b7]/40" : "border-white/80")} />
      {target && !game && (
        <button
          type="button"
          onClick={use}
          className="ov-pop pointer-events-auto absolute left-1/2 top-[calc(50%+28px)] z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-950/75 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur"
          style={{ animationDuration: "0.25s" }}
        >
          <kbd className="grid h-5 min-w-5 place-items-center rounded-md bg-white px-1 text-[11px] font-bold text-[#0f172a]">{touch ? "Tap" : locked ? "Click" : "E"}</kbd>
          {target.verb[0].toUpperCase() + target.verb.slice(1)}
        </button>
      )}
      {!touch && !panelOpen && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-xl bg-slate-950/70 px-3 py-1.5 text-[11px] font-medium text-white backdrop-blur">
          {locked ? (
            <>
              <b>W A S D</b> walk · <b>Shift</b> run · <b>mouse</b> to look · <b>click</b> or <b>E</b> talk / use / sit · <b>Esc</b> free the mouse
            </>
          ) : (
            <>
              <b>Click</b> to look with the mouse · <b>W A S D</b> walk · <b>Shift</b> run · <b>E</b> talk / use / sit · <b>P</b> photo · <b>V</b> / <b>Esc</b> exit
            </>
          )}
        </div>
      )}
      {touch && <Joystick />}
      {touch && (
        <button
          type="button"
          onClick={use}
          disabled={!target}
          className="pointer-events-auto absolute bottom-[calc(10.5rem+env(safe-area-inset-bottom))] right-6 z-20 grid h-16 w-16 place-items-center rounded-full bg-white/85 text-sm font-bold text-[#0f172a] shadow-xl ring-1 ring-black/10 backdrop-blur active:scale-95 disabled:opacity-40"
          aria-label="Use"
        >
          Use
        </button>
      )}
      {game === "parcel" && <ParcelCatch onClose={() => useFp.getState().set({ game: null })} />}
    </>
  );
}

/** Thumb stick for phones/tablets: push up to walk, further to run. */
function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const id = useRef<number | null>(null);
  const R = 48;
  const apply = (e: React.PointerEvent) => {
    const r = base.current!.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(dx, dy);
    if (l > R) (dx = (dx / l) * R), (dy = (dy / l) * R);
    setKnob({ x: dx, y: dy });
    useFp.getState().set({ joy: { x: dx / R, y: -dy / R } });
  };
  const end = () => {
    id.current = null;
    setKnob({ x: 0, y: 0 });
    useFp.getState().set({ joy: { x: 0, y: 0 } });
  };
  return (
    <div
      ref={base}
      className="pointer-events-auto absolute bottom-[calc(7.5rem+env(safe-area-inset-bottom))] left-6 z-20 h-32 w-32 touch-none rounded-full bg-slate-950/25 ring-2 ring-white/50 backdrop-blur-sm"
      onPointerDown={(e) => {
        id.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        apply(e);
      }}
      onPointerMove={(e) => id.current === e.pointerId && apply(e)}
      onPointerUp={end}
      onPointerCancel={end}
      aria-label="Move"
    >
      <span className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/85 shadow-lg" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))` }} />
    </div>
  );
}

/** Arcade machine mini game: catch the falling parcels (Shopee orange, Lazada blue), dodge the 💣 returns. 30 seconds. */
function ParcelCatch({ onClose }: { onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(30);
  const [over, setOver] = useState(false);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem("ov:parcel-best")) || 0;
    } catch {
      return 0;
    }
  });
  const [round, setRound] = useState(0);

  useEffect(() => {
    const cv = canvas.current!;
    const g = cv.getContext("2d")!;
    const W = 320;
    const H = 420;
    const sounds = useOffice.getState().settings.sounds;
    let basket = W / 2;
    let target = W / 2;
    let items: { x: number; y: number; v: number; kind: "s" | "l" | "bomb" }[] = [];
    let spawn = 0;
    let pts = 0;
    let t0 = performance.now();
    let raf = 0;
    let done = false;
    const keys = new Set<string>();
    const kd = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      keys.add(e.key.toLowerCase());
    };
    const ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const mv = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      target = ((e.clientX - r.left) / r.width) * W;
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    cv.addEventListener("pointermove", mv);
    cv.addEventListener("pointerdown", mv);
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = (now - t0) / 1000;
      const remain = Math.max(0, 30 - elapsed);
      if (keys.has("arrowleft") || keys.has("a")) target = basket - 400 * dt;
      if (keys.has("arrowright") || keys.has("d")) target = basket + 400 * dt;
      basket += (Math.max(30, Math.min(W - 30, target)) - basket) * Math.min(1, dt * 14);
      spawn -= dt;
      if (spawn <= 0 && remain > 0) {
        spawn = Math.max(0.28, 0.8 - elapsed * 0.017);
        const r = Math.random();
        items.push({ x: 20 + Math.random() * (W - 40), y: -20, v: 120 + elapsed * 7 + Math.random() * 60, kind: r < 0.14 ? "bomb" : r < 0.6 ? "s" : "l" });
      }
      for (const it of items) it.y += it.v * dt;
      const caught = items.filter((it) => it.y > H - 52 && it.y < H - 24 && Math.abs(it.x - basket) < 34);
      for (const c of caught) {
        pts += c.kind === "bomb" ? -3 : 1;
        playSound(c.kind === "bomb" ? "pop" : "step", sounds);
      }
      items = items.filter((it) => !caught.includes(it) && it.y < H + 20);
      // draw
      g.clearRect(0, 0, W, H);
      const grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, "#0f172a");
      grd.addColorStop(1, "#1e3a5f");
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      for (const it of items) {
        if (it.kind === "bomb") {
          g.font = "22px system-ui";
          g.fillText("💣", it.x - 11, it.y + 8);
        } else {
          g.fillStyle = it.kind === "s" ? "#eb6834" : "#2a78d6";
          g.fillRect(it.x - 12, it.y - 10, 24, 20);
          g.fillStyle = "rgba(255,255,255,.75)";
          g.fillRect(it.x - 12, it.y - 2, 24, 3);
        }
      }
      g.fillStyle = "#fbbf24";
      g.fillRect(basket - 32, H - 30, 64, 12);
      g.fillStyle = "#b45309";
      g.fillRect(basket - 32, H - 18, 64, 4);
      setScore(pts);
      setLeft(Math.ceil(remain));
      if (remain <= 0 && !items.length && !done) {
        done = true;
        setOver(true);
        setBest((b) => {
          const nb = Math.max(b, pts);
          try {
            localStorage.setItem("ov:parcel-best", String(nb));
          } catch {}
          return nb;
        });
        if (pts > 0) playSound("chaching", sounds);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    t0 = performance.now();
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      cv.removeEventListener("pointermove", mv);
      cv.removeEventListener("pointerdown", mv);
    };
  }, [round, onClose]);

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 grid place-items-center bg-slate-950/50 backdrop-blur-[2px]">
      <div className="ov-pop overflow-hidden rounded-2xl bg-[#0f172a] p-3 text-white shadow-2xl ring-2 ring-pink-500/60">
        <div className="mb-2 flex items-center gap-3 text-sm font-bold">
          <span>📦 Parcel Catch</span>
          <span className="ml-auto tabular-nums">Score {score}</span>
          <span className="tabular-nums text-[#f9a8d4]">{left}s</span>
          <button type="button" onClick={onClose} className="rounded-md px-1.5 text-[#94a3b8] hover:text-white" aria-label="Close">
            ✕
          </button>
        </div>
        <div className="relative">
          <canvas ref={canvas} width={320} height={420} className="block h-[420px] w-[320px] touch-none rounded-xl" />
          {over && (
            <div className="absolute inset-0 grid place-items-center rounded-xl bg-slate-950/70 text-center">
              <div>
                <div className="text-3xl font-extrabold">{score} parcels</div>
                <div className="text-sm text-[#cbd5e1]">Best: {best}</div>
                <div className="mt-3 flex justify-center gap-2">
                  <button type="button" onClick={() => (setOver(false), setScore(0), setRound((r) => r + 1))} className="rounded-lg bg-pink-500 px-3 py-1.5 text-sm font-bold">
                    Play again
                  </button>
                  <button type="button" onClick={onClose} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-bold">
                    Back to the office
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="mt-2 text-center text-[11px] text-[#94a3b8]">← → or mouse / finger to move · catch 🟧 Shopee and 🟦 Lazada parcels · dodge 💣 returns (−3)</div>
      </div>
    </div>
  );
}
