// Shopee draft listing from a product launch: pure helpers (unit-tested; server and browser).
// The item is created with item_status "UNLIST", so buyers can't see it until the owner publishes it in Seller Centre.

export type AttrInput = "select" | "combo" | "text" | "multi";

export interface DraftAttr {
  id: number;
  name: string;
  input: AttrInput;
  values: { id: number; name: string }[];
  units: string[];
}

export interface DraftChannel {
  id: number;
  name: string;
  /** SIZE_SELECTION needs a size_id */
  sizes: { id: string; name: string }[];
}

export interface DraftCategory {
  id: number;
  path: string;
}

export interface DraftInput {
  categoryId: number;
  title: string;
  description: string;
  price: number;
  stock: number;
  sku?: string;
  weightKg: number;
  dims: { l: number; w: number; h: number };
  imageIds: string[];
  attrs: { id: number; valueId?: number; text?: string; unit?: string }[];
  channels: { id: number; sizeId?: string }[];
  brand?: { id: number; name: string } | null;
}

export const SHOPEE_TITLE_MAX = 120;
export const SHOPEE_DESC_MAX = 3000;

/** Shopee input_type: 1 single drop-down, 2 single combo box, 3 free text, 4 multi drop-down, 5 multi combo box. */
const INPUT: Record<number, AttrInput> = { 1: "select", 2: "combo", 3: "text", 4: "multi", 5: "multi" };

/** The mandatory attributes of one category, from v2.product.get_attribute_tree. */
export function mandatoryAttrs(raw: unknown, categoryId: number): DraftAttr[] {
  const list = ((raw as { response?: { list?: { category_id?: number; attribute_tree?: unknown[] }[] } })?.response?.list ?? []) as { category_id?: number; attribute_tree?: unknown[] }[];
  const cat = list.find((c) => Number(c.category_id) === categoryId) ?? list[0];
  return (cat?.attribute_tree ?? [])
    .map((a) => a as { attribute_id?: number; mandatory?: boolean; name?: string; multi_lang?: { language?: string; value?: string }[]; attribute_value_list?: { value_id?: number; name?: string }[]; attribute_info?: { input_type?: number; attribute_unit_list?: string[] } })
    .filter((a) => a.mandatory && a.attribute_id)
    .map((a) => ({
      id: Number(a.attribute_id),
      name: a.multi_lang?.find((m) => m.language === "en")?.value || a.name || `Attribute ${a.attribute_id}`,
      input: INPUT[a.attribute_info?.input_type ?? 1] ?? "select",
      values: (a.attribute_value_list ?? []).filter((v) => v.value_id).map((v) => ({ id: Number(v.value_id), name: String(v.name ?? v.value_id) })),
      units: a.attribute_info?.attribute_unit_list ?? [],
    }));
}

/** "Home & Living › Kitchenware › Knives" for each recommended category id, from v2.product.get_category. */
export function categoryPaths(all: { category_id: number; parent_category_id: number; display_category_name?: string; original_category_name?: string; has_children?: boolean }[], ids: number[]): DraftCategory[] {
  const by = new Map(all.map((c) => [Number(c.category_id), c]));
  return ids
    .map((id) => {
      const names: string[] = [];
      let c = by.get(Number(id));
      for (let i = 0; c && i < 8; i++) {
        names.unshift(c.display_category_name || c.original_category_name || String(c.category_id));
        c = c.parent_category_id ? by.get(Number(c.parent_category_id)) : undefined;
      }
      return { id: Number(id), path: names.join(" › ") || `Category ${id}` };
    })
    .filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i);
}

/** Shipping channels the shop has switched on, from v2.logistics.get_channel_list. Checkout (masked) channels only. */
export function shopChannels(raw: unknown): DraftChannel[] {
  const list = ((raw as { response?: { logistics_channel_list?: unknown[] } })?.response?.logistics_channel_list ?? []) as {
    logistics_channel_id?: number;
    logistics_channel_name?: string;
    enabled?: boolean;
    mask_channel_id?: number;
    fee_type?: string;
    size_list?: { size_id?: string; name?: string }[];
  }[];
  return list
    .filter((c) => c.enabled && c.logistics_channel_id && !c.mask_channel_id)
    .map((c) => ({ id: Number(c.logistics_channel_id), name: c.logistics_channel_name || `Channel ${c.logistics_channel_id}`, sizes: c.fee_type === "SIZE_SELECTION" ? (c.size_list ?? []).filter((s) => s.size_id).map((s) => ({ id: String(s.size_id), name: s.name ?? String(s.size_id) })) : [] }));
}

/** Plain text for Shopee's description box: no markdown, within the limit. */
export function plainDescription(s: string) {
  return s
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#+\s*/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, SHOPEE_DESC_MAX);
}

/** What's missing or wrong, in plain words. Empty = ready to send. */
export function draftProblems(d: DraftInput, attrs: DraftAttr[], brandRequired: boolean): string[] {
  const out: string[] = [];
  if (!d.categoryId) out.push("Choose a category.");
  if (!d.title.trim()) out.push("The title is empty.");
  else if (d.title.length > SHOPEE_TITLE_MAX) out.push(`The title is over ${SHOPEE_TITLE_MAX} characters.`);
  if (d.description.trim().length < 20) out.push("The description is too short.");
  if (!(d.price >= 0.1)) out.push("Enter a price.");
  if (!Number.isInteger(d.stock) || d.stock < 0) out.push("Enter the stock (a whole number).");
  if (!(d.weightKg > 0)) out.push("Enter the parcel weight.");
  if (![d.dims.l, d.dims.w, d.dims.h].every((x) => Number.isFinite(x) && x >= 1)) out.push("Enter the parcel size (length, width, height in cm).");
  if (!d.imageIds.length) out.push("Add at least one photo.");
  if (!d.channels.length) out.push("Tick at least one shipping channel.");
  for (const a of attrs) {
    const v = d.attrs.find((x) => x.id === a.id);
    if (!v || (!v.valueId && !(v.text ?? "").trim())) out.push(`Fill in “${a.name}”.`);
  }
  if (brandRequired && !d.brand) out.push("Choose a brand.");
  return out;
}

/** The v2.product.add_item body. */
export function addItemBody(d: DraftInput): Record<string, unknown> {
  return {
    item_name: d.title.trim().slice(0, SHOPEE_TITLE_MAX),
    description: plainDescription(d.description),
    original_price: Math.round(d.price * 100) / 100,
    seller_stock: [{ stock: Math.max(0, Math.round(d.stock)) }],
    weight: Math.round(d.weightKg * 1000) / 1000,
    dimension: { package_length: Math.ceil(d.dims.l), package_width: Math.ceil(d.dims.w), package_height: Math.ceil(d.dims.h) },
    category_id: d.categoryId,
    image: { image_id_list: d.imageIds.slice(0, 9) },
    logistic_info: d.channels.map((c) => ({ logistic_id: c.id, enabled: true, ...(c.sizeId ? { size_id: Number(c.sizeId) } : {}) })),
    attribute_list: d.attrs
      .filter((a) => a.valueId || (a.text ?? "").trim())
      .map((a) => ({ attribute_id: a.id, attribute_value_list: [a.valueId ? { value_id: a.valueId } : { value_id: 0, original_value_name: (a.text ?? "").trim(), ...(a.unit ? { value_unit: a.unit } : {}) }] })),
    brand: d.brand && d.brand.id ? { brand_id: d.brand.id, original_brand_name: d.brand.name } : { brand_id: 0, original_brand_name: "NoBrand" },
    condition: "NEW",
    item_status: "UNLIST",
    ...(d.sku?.trim() ? { item_sku: d.sku.trim().slice(0, 100) } : {}),
  };
}

/** Where the owner checks and publishes it. */
export const sellerCentreLink = (itemId: number | string) => `https://seller.shopee.com.my/portal/product/${itemId}`;
