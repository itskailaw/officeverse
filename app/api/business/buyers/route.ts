import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/ai/server/guard";
import { getMembership } from "@/lib/integrations/store";
import { buyersFor } from "@/lib/integrations/buyers";
import { backfillBuyers } from "@/lib/integrations/buyers-backfill";
import { getWsState } from "@/lib/integrations/ws-state";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Where buyers are (state, city, repeat buyers) from synced orders. */
export async function GET(req: Request) {
  try {
    const m = await getMembership();
    const days = Math.min(365, Math.max(7, Number(new URL(req.url).searchParams.get("days")) || 90));
    const s = await buyersFor(m.workspaceId, days);
    const bf = await getWsState<{ shopee?: boolean; lazada?: boolean; stats?: unknown }>(m.workspaceId, "buyers-backfill-v2", {});
    return NextResponse.json({ ...s, backfilled: !!bf.shopee && !!bf.lazada, stats: bf.stats ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Fill in the location of older orders (runs in parts; call again until done). */
export async function POST() {
  try {
    const m = await getMembership();
    return NextResponse.json(await backfillBuyers(m.workspaceId));
  } catch (e) {
    return errorResponse(e);
  }
}
