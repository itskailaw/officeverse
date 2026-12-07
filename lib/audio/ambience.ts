"use client";

// Ambient office sound, made live with Web Audio (no files): a soft murmur and keyboard clicks
// while staff are in, rain on the roof when it rains, birds by day and crickets at night.
// Off until the CEO turns it on (browsers need a click before playing sound).

import { create } from "zustand";

export interface AmbienceScene {
  /** 0..1: share of staff in the office */
  busy: number;
  raining: boolean;
  night: boolean;
  /** walk mode is louder and closer */
  close: boolean;
}

/** Target loudness of each layer for a scene. Pure, unit-tested. */
export function ambienceMix(s: AmbienceScene) {
  const near = s.close ? 1 : 0.6;
  return {
    murmur: +(Math.min(1, s.busy) * 0.5 * near).toFixed(3),
    keys: +(Math.min(1, s.busy) * (s.night ? 0.3 : 1) * near).toFixed(3),
    rain: s.raining ? 0.55 : 0,
    birds: !s.night && !s.raining ? 0.8 : 0,
    crickets: s.night && !s.raining ? 0.7 : 0,
  };
}

const KEY = "ov:ambience";

class Engine {
  ctx: AudioContext;
  out: GainNode;
  murmur: GainNode;
  rain: GainNode;
  level = { keys: 0, birds: 0, crickets: 0 };
  timers: number[] = [];
  noiseBuf: AudioBuffer;
  constructor(volume: number) {
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.gain.value = volume;
    this.out.connect(this.ctx.destination);
    // 4 seconds of noise, looped
    const len = this.ctx.sampleRate * 4;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // brown-ish noise: warmer than white
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    this.murmur = this.loop("bandpass", 420, 0.6);
    this.rain = this.loop("highpass", 900, 0.4, true);
    this.tick();
  }
  private loop(type: BiquadFilterType, freq: number, q: number, white = false) {
    const src = this.ctx.createBufferSource();
    if (white) {
      const len = this.ctx.sampleRate * 3;
      const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      src.buffer = b;
    } else src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.out);
    src.start();
    return g;
  }
  set(mix: ReturnType<typeof ambienceMix>) {
    const t = this.ctx.currentTime;
    this.murmur.gain.setTargetAtTime(mix.murmur * 0.35, t, 1.5);
    this.rain.gain.setTargetAtTime(mix.rain * 0.12, t, 2);
    this.level = { keys: mix.keys, birds: mix.birds, crickets: mix.crickets };
  }
  volume(v: number) {
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2);
  }
  private chirp(at: number, f0: number, f1: number, dur: number, vol: number) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(this.out);
    o.start(at);
    o.stop(at + dur + 0.02);
  }
  private click(at: number, vol: number) {
    const len = Math.floor(this.ctx.sampleRate * 0.02);
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const s = this.ctx.createBufferSource();
    s.buffer = b;
    const f = this.ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(f).connect(g).connect(this.out);
    s.start(at);
  }
  /** Schedules the next second of small sounds (birds, crickets, typing). */
  private tick = () => {
    if (this.ctx.state === "closed") return;
    const t = this.ctx.currentTime + 0.05;
    const { keys, birds, crickets } = this.level;
    if (keys > 0 && Math.random() < 0.55 * keys) {
      const n = 3 + Math.floor(Math.random() * 6);
      for (let i = 0; i < n; i++) this.click(t + i * (0.07 + Math.random() * 0.06), 0.03 * keys);
    }
    if (birds > 0 && Math.random() < 0.22 * birds) {
      const base = 2400 + Math.random() * 1600;
      const n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) this.chirp(t + i * 0.13, base, base * (1.3 + Math.random() * 0.3), 0.09, 0.03 * birds);
    }
    if (crickets > 0 && Math.random() < 0.5 * crickets) {
      for (let i = 0; i < 6; i++) this.chirp(t + i * 0.045, 4400, 4300, 0.03, 0.012 * crickets);
    }
    this.timers.push(window.setTimeout(this.tick, 900 + Math.random() * 400));
    if (this.timers.length > 8) this.timers.shift();
  };
  close() {
    this.timers.forEach((id) => window.clearTimeout(id));
    void this.ctx.close();
  }
}

let engine: Engine | null = null;

interface AmbienceState {
  on: boolean;
  volume: number;
  toggle(): void;
  setVolume(v: number): void;
  /** called by the office every few seconds */
  update(scene: AmbienceScene): void;
}

function saved(): { on: boolean; volume: number } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v.volume === "number") return { on: false, volume: v.volume }; // start muted: browsers need a click first
  } catch {}
  return { on: false, volume: 0.6 };
}

export const useAmbience = create<AmbienceState>((set, get) => ({
  on: false,
  volume: typeof window === "undefined" ? 0.6 : saved().volume,
  toggle() {
    const on = !get().on;
    try {
      if (on) {
        engine ??= new Engine(get().volume);
        void engine.ctx.resume();
      } else {
        engine?.close();
        engine = null;
      }
    } catch {
      return;
    }
    set({ on });
  },
  setVolume(v) {
    set({ volume: v });
    engine?.volume(v);
    try {
      localStorage.setItem(KEY, JSON.stringify({ volume: v }));
    } catch {}
  },
  update(scene) {
    engine?.set(ambienceMix(scene));
  },
}));
