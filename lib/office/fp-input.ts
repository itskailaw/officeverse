"use client";

import { create } from "zustand";
import type { FurnitureItem, Seat } from "@/lib/data/types";
import { sizeOf } from "./catalog";

/** What pressing E (or the on-screen button) would do right now in walk mode. */
export type FpTarget =
  | { kind: "staff"; id: string; name: string; verb: string }
  | { kind: "furniture"; id: string; type: string; verb: string }
  | { kind: "seat"; id: string; verb: string }
  | { kind: "stand"; verb: string };

interface FpState {
  target: FpTarget | null;
  /** on-screen joystick (-1..1): x = strafe right, y = forward */
  joy: { x: number; y: number };
  /** increments when E / the Use button is pressed */
  use: number;
  sitting: string | null;
  game: "parcel" | null;
  /** the mouse is captured for looking around (desktop) */
  locked: boolean;
  set(p: Partial<Omit<FpState, "set">>): void;
}
export const useFp = create<FpState>((set) => ({ target: null, joy: { x: 0, y: 0 }, use: 0, sitting: null, game: null, locked: false, set: (p) => set(p) }));

/** Where the walk-mode / tour camera is looking (yaw, radians; written every frame), for the floor-plan arrow. */
export const fpView = { on: false, yaw: 0 };

/** Furniture you can use in walk mode, and what E does. */
export const FURNITURE_ACTIONS: Record<string, string> = {
  perf_screen: "open the Dashboard",
  exec_desk: "open the Dashboard",
  packing_table: "open Packing",
  parcel_stack: "open Packing",
  product_shelf: "open Stock",
  meeting_table: "call a meeting",
  whiteboard: "call a meeting",
  reception_desk: "see the Org chart",
  mini_hoop: "shoot a basket",
  court: "shoot hoops",
  arcade: "play Parcel Catch",
  pantry_counter: "grab a coffee",
  fridge: "grab a drink",
  snack_shelf: "grab a snack",
  bookshelf: "open Order history",
  printer: "print airway bills",
  server_rack: "check System health",
  conveyor: "open Packing",
  delivery_van: "open Packing",
  pallet_rack: "open Stock",
  koi_pond: "feed the koi",
  stage: "start the stand-up",
  tv_screen: "switch the live screen",
};

interface Agentish {
  id: string;
  x: number;
  z: number;
  isCEO?: boolean;
  pose: string;
}

/**
 * The nearest thing in front of you within reach: staff first, then furniture you can use, then a free seat.
 * `fx, fz` is the direction you're facing.
 */
export function findTarget(
  me: { x: number; z: number; fx: number; fz: number },
  agents: Iterable<Agentish>,
  names: Map<string, string>,
  furniture: FurnitureItem[],
  seats: Iterable<Seat>,
  isSeatFree: (id: string) => boolean,
): FpTarget | null {
  const ahead = (x: number, z: number, reach: number) => {
    const dx = x - me.x;
    const dz = z - me.z;
    const d = Math.hypot(dx, dz);
    if (d > reach) return null;
    const dot = d < 0.35 ? 1 : (dx * me.fx + dz * me.fz) / d;
    return dot < 0.35 ? null : d - dot * 0.3; // straight ahead wins ties
  };
  let best: { score: number; t: FpTarget } | null = null;
  const consider = (score: number | null, t: FpTarget) => {
    if (score != null && (!best || score < best.score)) best = { score, t };
  };
  for (const a of agents) {
    if (a.isCEO || a.pose === "held") continue;
    const name = names.get(a.id);
    if (name) consider(ahead(a.x, a.z, 2.1), { kind: "staff", id: a.id, name, verb: `talk to ${name.split(" ")[0]}` });
  }
  if (best) return (best as { t: FpTarget }).t;
  for (const f of furniture) {
    const verb = FURNITURE_ACTIONS[f.type];
    if (!verb) continue;
    const [w, d] = sizeOf(f);
    consider(ahead(f.x, f.z, Math.max(w, d) / 2 + 1.3), { kind: "furniture", id: f.id, type: f.type, verb });
  }
  if (best) return (best as { t: FpTarget }).t;
  for (const s of seats) {
    if (!s.sit || !isSeatFree(s.id)) continue;
    consider(ahead(s.x, s.z, 1.5), { kind: "seat", id: s.id, verb: "sit down" });
  }
  return best ? (best as { t: FpTarget }).t : null;
}
