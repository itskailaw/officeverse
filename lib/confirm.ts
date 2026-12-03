"use client";

import { create } from "zustand";

/** In-app confirm / notice cards (instead of the browser's grey pop-ups). */
export interface ConfirmRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** red confirm button for things that can't be undone */
  danger?: boolean;
  /** a notice: only an OK button */
  notice?: boolean;
  resolve: (ok: boolean) => void;
}

export const useConfirm = create<{ req: ConfirmRequest | null; set: (r: ConfirmRequest | null) => void }>((set) => ({ req: null, set: (req) => set({ req }) }));

/** Ask before doing something; resolves true when the CEO confirms. */
export function askConfirm(opts: Omit<ConfirmRequest, "resolve" | "notice">): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirm.getState().req?.resolve(false);
    useConfirm.getState().set({ ...opts, resolve });
  });
}

/** Tell the CEO something (one OK button). */
export function showNotice(title: string, message?: string): Promise<void> {
  return new Promise((resolve) => {
    useConfirm.getState().req?.resolve(false);
    useConfirm.getState().set({ title, message, notice: true, confirmLabel: "OK", resolve: () => resolve() });
  });
}
