import "server-only";
import { HttpError } from "@/lib/ai/server/guard";
import { listIntegrations } from "../store";
import { publicUpload, requireShopeeConfig, shopGet, shopPost, ShopeeError, type ShopeeConfig } from "./api";
import { validToken } from "./sync";
import { addItemBody, categoryPaths, mandatoryAttrs, shopChannels, type DraftAttr, type DraftCategory, type DraftChannel, type DraftInput } from "@/lib/data/shopee-draft";

type Conn = { cfg: ShopeeConfig; token: string; shopId: number };

async function conn(ws: string): Promise<Conn> {
  const [row] = await listIntegrations(ws, "shopee");
  if (!row) throw new HttpError(400, "Connect your Shopee shop first (Settings → Integrations).");
  if (row.status === "expired") throw new HttpError(400, "Your Shopee login has expired. Re-connect Shopee in Settings → Integrations.");
  const cfg = requireShopeeConfig();
  return { cfg, token: await validToken(cfg, row), shopId: Number(row.shop_id) };
}

/** Shopee's wording, plus what to do when the app lacks the Product permission. */
export function draftError(e: unknown): string {
  if (e instanceof HttpError) return e.message;
  if (e instanceof ShopeeError) {
    const t = `${e.code}: ${e.message}`;
    if (/permission|access|scope|not.?allowed|forbidden|denied|api_suspended|invalid_api/i.test(t))
      return `Shopee didn't allow adding products (${t}). Turn on the Product permission for your app in the Shopee Open Platform, then re-connect Shopee in Settings → Integrations.`;
    return `Shopee: ${e.message || e.code}`;
  }
  return e instanceof Error ? e.message : String(e);
}

// the full category list is large and rarely changes: keep it for 6 hours per server instance
let catCache: { at: number; list: { category_id: number; parent_category_id: number; display_category_name?: string; original_category_name?: string; has_children?: boolean }[] } | null = null;

/** Categories Shopee recommends for this title, with their full path. */
export async function suggestCategories(ws: string, title: string): Promise<DraftCategory[]> {
  const c = await conn(ws);
  const rec = await shopGet<{ response?: { category_id?: number[] } }>(c.cfg, "/api/v2/product/category_recommend", { item_name: title.slice(0, 120) }, c.token, c.shopId);
  const ids = rec.response?.category_id ?? [];
  if (!ids.length) return [];
  if (!catCache || Date.now() - catCache.at > 6 * 3600_000) {
    const all = await shopGet<{ response?: { category_list?: NonNullable<typeof catCache>["list"] } }>(c.cfg, "/api/v2/product/get_category", { language: "en" }, c.token, c.shopId);
    catCache = { at: Date.now(), list: all.response?.category_list ?? [] };
  }
  return categoryPaths(catCache.list, ids).slice(0, 6);
}

/** What one category needs: mandatory attributes, brands, and the shop's shipping channels. */
export async function categoryNeeds(ws: string, categoryId: number): Promise<{ attrs: DraftAttr[]; brandRequired: boolean; brands: { id: number; name: string }[]; channels: DraftChannel[] }> {
  const c = await conn(ws);
  const [tree, brands, ch] = await Promise.all([
    // the docs name the parameter category_id_list; their own sample uses category_ids — send both
    shopGet<unknown>(c.cfg, "/api/v2/product/get_attribute_tree", { category_id_list: categoryId, category_ids: categoryId, language: "en" }, c.token, c.shopId),
    shopGet<{ response?: { brand_list?: { brand_id: number; original_brand_name: string; display_brand_name?: string }[]; is_mandatory?: boolean } }>(
      c.cfg,
      "/api/v2/product/get_brand_list",
      { offset: 0, page_size: 100, category_id: categoryId, status: 1, language: "en" },
      c.token,
      c.shopId,
    ).catch(() => ({ response: { brand_list: [], is_mandatory: false } })),
    shopGet<unknown>(c.cfg, "/api/v2/logistics/get_channel_list", {}, c.token, c.shopId),
  ]);
  return {
    attrs: mandatoryAttrs(tree, categoryId),
    brandRequired: !!brands.response?.is_mandatory,
    brands: (brands.response?.brand_list ?? []).map((b) => ({ id: Number(b.brand_id), name: b.display_brand_name || b.original_brand_name })),
    channels: shopChannels(ch),
  };
}

/** Upload photos (data URLs) to Shopee's media space; returns their image ids. */
async function uploadImages(cfg: ShopeeConfig, images: string[]): Promise<string[]> {
  const ids: string[] = [];
  for (const [i, src] of images.slice(0, 9).entries()) {
    const m = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(src);
    if (!m) throw new HttpError(400, "Photos must be JPEG or PNG.");
    const bytes = Buffer.from(m[2], "base64");
    if (bytes.length > 9.5 * 1024 * 1024) throw new HttpError(400, "A photo is over 10 MB.");
    const form = new FormData();
    form.append("image", new Blob([bytes], { type: m[1] }), `photo-${i + 1}.${m[1] === "image/png" ? "png" : "jpg"}`);
    form.append("scene", "normal");
    const r = await publicUpload<{ response?: { image_info?: { image_id?: string } } }>(cfg, "/api/v2/media_space/upload_image", form);
    const id = r.response?.image_info?.image_id;
    if (!id) throw new HttpError(502, `Shopee didn't accept photo ${i + 1}.`);
    ids.push(id);
  }
  return ids;
}

/** Create the product on Shopee as UNLIST (hidden from buyers). Returns the new item id. */
export async function createShopeeDraft(ws: string, input: Omit<DraftInput, "imageIds">, images: string[]): Promise<{ itemId: number; warning?: string }> {
  const c = await conn(ws);
  const imageIds = await uploadImages(c.cfg, images);
  const r = await shopPost<{ response?: { item_id?: number }; warning?: string }>(c.cfg, "/api/v2/product/add_item", addItemBody({ ...input, imageIds }), c.token, c.shopId);
  const itemId = r.response?.item_id;
  if (!itemId) throw new HttpError(502, "Shopee didn't return the new product.");
  return { itemId, warning: r.warning || undefined };
}
