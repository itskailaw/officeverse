import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/ai/server/guard";
import { handleWebhook } from "@/lib/billing/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Stripe → OfficeVerse: subscription started, renewed, failed or cancelled. */
export async function POST(req: Request) {
  try {
    await handleWebhook(await req.text(), req.headers.get("stripe-signature"));
    return NextResponse.json({ received: true });
  } catch (e) {
    return errorResponse(e);
  }
}
