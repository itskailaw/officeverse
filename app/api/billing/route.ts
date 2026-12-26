import { NextResponse } from "next/server";
import { errorResponse, HttpError } from "@/lib/ai/server/guard";
import { getMembership, requireRole } from "@/lib/integrations/store";
import { accessFor, billingEnabled, checkoutUrl, getBilling, getUsage, planPrices, portalUrl } from "@/lib/billing/server";
import { PLANS, type PlanId } from "@/lib/billing/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The workspace's plan, this month's use, and the plans on offer. */
export async function GET() {
  try {
    const m = await getMembership();
    if (!billingEnabled()) return NextResponse.json({ enabled: false });
    const [a, used, prices, b] = await Promise.all([accessFor(m.workspaceId), getUsage(m.workspaceId), planPrices(), getBilling(m.workspaceId)]);
    return NextResponse.json(
      { enabled: true, access: a, used, prices, plans: [PLANS.starter, PLANS.pro], canManage: !!b?.customerId, owner: m.role === "owner" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}

/** { action: "checkout", plan } or { action: "portal" } → { url } (owner only). */
export async function POST(req: Request) {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const body = (await req.json().catch(() => ({}))) as { action?: string; plan?: PlanId };
    const origin = new URL(req.url).origin;
    if (body.action === "checkout") {
      if (body.plan !== "starter" && body.plan !== "pro") throw new HttpError(400, "Choose a plan.");
      return NextResponse.json({ url: await checkoutUrl(m.workspaceId, body.plan, origin) });
    }
    if (body.action === "portal") return NextResponse.json({ url: await portalUrl(m.workspaceId, origin) });
    throw new HttpError(400, "Unknown action.");
  } catch (e) {
    return errorResponse(e);
  }
}
