import { NextResponse } from "next/server";
import { errorResponse, HttpError, rateLimit } from "@/lib/ai/server/guard";
import { getMembership, requireRole } from "@/lib/integrations/store";
import { checkPrice, getWatches, setWatch } from "@/lib/integrations/pricewatch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Saved competitor checks. */
export async function GET() {
  try {
    const m = await getMembership();
    return NextResponse.json({ watches: await getWatches(m.workspaceId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}

/** { key, product, variation?, ours } → check now; { key, watch } → weekly watch on/off. Owner only. */
export async function POST(req: Request) {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const b = (await req.json().catch(() => ({}))) as { key?: string; product?: string; variation?: string; ours?: number; watch?: boolean };
    if (!b.key || b.key.length > 200) throw new HttpError(400, "No product.");
    if (typeof b.watch === "boolean" && !b.product) {
      await setWatch(m.workspaceId, b.key, b.watch);
      return NextResponse.json({ ok: true });
    }
    if (!b.product?.trim() || !(Number(b.ours) > 0)) throw new HttpError(400, "No product or price.");
    rateLimit(m.userId);
    const r = await checkPrice(m.workspaceId, b.key, { product: b.product.slice(0, 160), variation: b.variation?.slice(0, 80), ours: Number(b.ours) });
    return NextResponse.json({ result: r });
  } catch (e) {
    return errorResponse(e);
  }
}
