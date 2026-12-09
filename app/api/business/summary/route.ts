import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/ai/server/guard";
import { getServerSupabase } from "@/lib/supabase/server";
import { getMembership } from "@/lib/integrations/store";
import { liveSummary } from "@/lib/integrations/summary";
import { getWsState, setWsState } from "@/lib/integrations/ws-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Working the summary out reads a month of orders from the database, which is heavy on
 * Supabase's download (egress) allowance. So the result is kept for a few minutes and every
 * open tab, the TV and the iPad share it. `?fresh=1` (after a manual sync) skips the copy.
 */
const KEEP_MS = 3 * 60 * 1000;
const KEY = "summary_cache";

/** Live business summary from synced marketplace data (RLS-scoped to the caller). */
export async function GET(req: Request) {
  try {
    const sb = await getServerSupabase();
    if (!sb) return NextResponse.json({ live: false });
    const m = await getMembership();
    const fresh = new URL(req.url).searchParams.get("fresh") === "1";
    if (!fresh) {
      const kept = await getWsState<{ at?: number; summary?: unknown } | null>(m.workspaceId, KEY, null).catch(() => null);
      if (kept?.at && kept.summary && Date.now() - kept.at < KEEP_MS) {
        return NextResponse.json(kept.summary, { headers: { "Cache-Control": "no-store" } });
      }
    }
    const summary = await liveSummary(sb, m.workspaceId);
    if (summary) await setWsState(m.workspaceId, KEY, { at: Date.now(), summary }).catch(() => false);
    return NextResponse.json(summary ?? { live: false }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
