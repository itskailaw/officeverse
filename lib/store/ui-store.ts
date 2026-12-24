"use client";

import { create } from "zustand";

export type Mode = "live" | "build";
export type Dialog = null | "dashboard" | "meeting-call" | "hire" | "settings" | "team" | "edit-employee" | "fulfil" | "purchases" | "subtitles" | "stock" | "marketing" | "payouts" | "prices" | "business" | "launch";

export interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  text: string;
  /** optional button on the alert, e.g. Undo */
  action?: { label: string; run: () => void };
}

interface UIState {
  mode: Mode;
  selectedEmployeeId: string | null;
  hoveredId: string | null;
  heldId: string | null;
  selectedFurnitureId: string | null;
  draggingFurniture: boolean;
  furnitureDrag: { id: string; x: number; z: number; dx: number; dz: number } | null;
  dialog: Dialog;
  editEmployeeId: string | null;
  dashboardTab: string;
  settingsTab: string;
  fulfilStage: "process" | "ship";
  notificationsOpen: boolean;
  companyFilter: string | "all";
  /** first-person walk mode (WASD) */
  firstPerson: boolean;
  /** open the employee panel on this tab (e.g. "chat" when you walk up to someone) */
  panelTab: string | null;
  /** hologram mode: live charts float above each room */
  holo: boolean;
  /** guided tour through every department */
  tour: boolean;
  /** video call with this employee */
  callWith: string | null;
  /** TV / big-screen mode: slow camera, big numbers, menus hidden */
  tv: boolean;
  /** with the next snap, make a share card (picture + today's numbers) */
  snapCard: boolean;
  /** photo mode: menus hidden for a clean picture */
  photo: boolean;
  /** bump to save a picture of the 3D view */
  snap: number;
  cameraCommand: { kind: "rotate"; dir: 1 | -1; n: number } | { kind: "zoom"; dir: 1 | -1; n: number } | { kind: "reset"; n: number } | { kind: "save"; n: number } | { kind: "focus"; x: number; z: number; zoom?: number; n: number } | null;
  toasts: Toast[];
  set(patch: Partial<UIState>): void;
  toast(kind: Toast["kind"], text: string, opts?: { action?: Toast["action"]; ms?: number }): void;
  dismiss(id: number): void;
  camera(cmd: { kind: "rotate"; dir: 1 | -1 } | { kind: "zoom"; dir: 1 | -1 } | { kind: "reset" } | { kind: "save" } | { kind: "focus"; x: number; z: number; zoom?: number }): void;
}

let toastId = 0;
let camN = 0;

export const useUI = create<UIState>()((set) => ({
  mode: "live",
  selectedEmployeeId: null,
  hoveredId: null,
  heldId: null,
  selectedFurnitureId: null,
  draggingFurniture: false,
  furnitureDrag: null,
  dialog: null,
  fulfilStage: "process",
  editEmployeeId: null,
  dashboardTab: "overview",
  settingsTab: "office",
  notificationsOpen: false,
  companyFilter: "all",
  firstPerson: false,
  panelTab: null,
  holo: false,
  tour: false,
  tv: false,
  callWith: null,
  snapCard: false,
  photo: false,
  snap: 0,
  cameraCommand: null,
  toasts: [],
  set: (patch) => set(patch),
  toast: (kind, text, opts) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts, { id, kind, text, action: opts?.action }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), opts?.ms ?? (opts?.action ? 10_000 : 4200));
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  camera: (cmd) => set({ cameraCommand: { ...cmd, n: ++camN } as UIState["cameraCommand"] }),
}));
