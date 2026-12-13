import { NextResponse } from "next/server";
import { errorResponse, HttpError } from "@/lib/ai/server/guard";
import { getMembership, requireRole } from "@/lib/integrations/store";
import { createVoiceKey, listVoiceKeys, revokeVoiceKey } from "@/lib/integrations/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const H = { "Cache-Control": "no-store" };

/** The owner's Siri keys: list (never the key itself), create (shown once), switch off. */
export async function GET() {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    return NextResponse.json({ keys: await listVoiceKeys(m.workspaceId) }, { headers: H });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const body = (await req.json().catch(() => ({}))) as { label?: string };
    if ((await listVoiceKeys(m.workspaceId)).length >= 5) throw new HttpError(400, "You already have 5 voice keys — switch one off first.");
    const r = await createVoiceKey(m.workspaceId, String(body.label ?? "Siri").trim());
    return NextResponse.json(r, { headers: H });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!(await revokeVoiceKey(m.workspaceId, id))) throw new HttpError(400, "Couldn't switch that key off.");
    return NextResponse.json({ ok: true }, { headers: H });
  } catch (e) {
    return errorResponse(e);
  }
}
