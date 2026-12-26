import { NextResponse } from "next/server";
import { errorResponse, HttpError, rateLimit, requireUser } from "@/lib/ai/server/guard";
import { meterUser } from "@/lib/billing/server";
import { buildLaunch } from "@/lib/ai/server/launch";
import type { Who } from "@/lib/ai/server/marketing";
import { DEFAULT_SHOP, shopForWorkspace } from "@/lib/ai/server/shop";
import { getMembership } from "@/lib/integrations/store";
import type { LaunchPlatform } from "@/lib/data/launch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 180;

const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max).trim() : "");
const imgs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 4) : []);

/** New product launch: photo(s) in, listing + poster text + price advice out. */
export async function POST(req: Request) {
  try {
    const user = await requireUser();
    rateLimit(user);
    await meterUser("launch");
    const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const e = (body.employee ?? {}) as Record<string, unknown>;
    const who: Who = { name: s(e.name, 60) || "Hafiz", title: s(e.title, 80) || "Marketplace Specialist", model: s(e.model, 40) || undefined };
    const platforms = (Array.isArray(body.platforms) ? body.platforms : []).filter((p): p is LaunchPlatform => p === "shopee" || p === "lazada");
    if (!platforms.length) throw new HttpError(400, "Choose Shopee, Lazada or both.");
    const languages = (Array.isArray(body.languages) ? body.languages : ["en"]).filter((l): l is "en" | "ms" => l === "en" || l === "ms");
    const cost = typeof body.cost === "number" && Number.isFinite(body.cost) && body.cost > 0 ? body.cost : null;
    const shop = user === "local" ? DEFAULT_SHOP : await getMembership().then((m) => shopForWorkspace(m.workspaceId)).catch(() => DEFAULT_SHOP);
    const out = await buildLaunch(
      who,
      { photos: imgs(body.photos), shots: imgs(body.shots), name: s(body.name, 120), notes: s(body.notes, 2000), cost, competitors: s(body.competitors, 3000), platforms, languages: languages.length ? languages : ["en"] },
      shop,
    );
    return NextResponse.json(out, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
