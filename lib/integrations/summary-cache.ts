import "server-only";
import { getWsState, setWsState } from "./ws-state";
import type { LiveSummary } from "./summary";

/**
 * Working the summary out reads a month of orders (heavy on Supabase's download allowance), so the
 * result is kept a few minutes and shared by every tab, the TV, the iPad and Siri.
 */
const KEY = "summary_cache";
export const SUMMARY_KEEP_MS = 3 * 60 * 1000;

export async function cachedSummary(ws: string, compute: () => Promise<LiveSummary | null>, opts: { fresh?: boolean; maxAgeMs?: number } = {}) {
  if (!opts.fresh) {
    const kept = await getWsState<{ at?: number; summary?: LiveSummary } | null>(ws, KEY, null).catch(() => null);
    if (kept?.at && kept.summary && Date.now() - kept.at < (opts.maxAgeMs ?? SUMMARY_KEEP_MS)) return kept.summary;
  }
  const summary = await compute();
  if (summary) await setWsState(ws, KEY, { at: Date.now(), summary }).catch(() => false);
  return summary;
}
