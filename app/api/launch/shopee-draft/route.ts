import { NextResponse } from "next/server";
import { errorResponse, HttpError } from "@/lib/ai/server/guard";
import { getMembership, requireRole } from "@/lib/integrations/store";
import { categoryNeeds, createShopeeDraft, draftError, suggestCategories } from "@/lib/integrations/shopee/draft";
import type { DraftInput } from "@/lib/data/shopee-draft";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Shopee draft listing from a product launch. Owner only.
 *   { action: "suggest", title }            → { categories }
 *   { action: "category", categoryId }      → { attrs, brandRequired, brands, channels }
 *   { action: "create", input, images[] }   → { itemId } (created as UNLIST)
 */
export async function POST(req: Request) {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const body = (await req.json().catch(() => null)) as { action?: string; title?: string; categoryId?: number; input?: Omit<DraftInput, "imageIds">; images?: string[] } | null;
    try {
      if (body?.action === "suggest") {
        if (!body.title?.trim()) throw new HttpError(400, "No title.");
        return NextResponse.json({ categories: await suggestCategories(m.workspaceId, body.title) });
      }
      if (body?.action === "category") {
        const id = Number(body.categoryId);
        if (!id) throw new HttpError(400, "No category.");
        return NextResponse.json(await categoryNeeds(m.workspaceId, id));
      }
      if (body?.action === "create") {
        if (!body.input || !Array.isArray(body.images) || !body.images.length) throw new HttpError(400, "Missing the product details or photos.");
        return NextResponse.json(await createShopeeDraft(m.workspaceId, body.input, body.images));
      }
      throw new HttpError(400, "Unknown action.");
    } catch (e) {
      if (e instanceof HttpError) throw e;
      return NextResponse.json({ error: draftError(e) }, { status: 502 });
    }
  } catch (e) {
    return errorResponse(e);
  }
}
