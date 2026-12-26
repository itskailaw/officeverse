import { test } from "node:test";
import assert from "node:assert/strict";
import { addItemBody, categoryPaths, draftProblems, mandatoryAttrs, plainDescription, shopChannels, type DraftInput } from "../lib/data/shopee-draft.ts";

const tree = {
  response: {
    list: [
      {
        category_id: 101,
        attribute_tree: [
          { attribute_id: 1, mandatory: true, name: "Jenama", multi_lang: [{ language: "en", value: "Material" }], attribute_value_list: [{ value_id: 11, name: "Bamboo" }, { value_id: 12, name: "Wood" }], attribute_info: { input_type: 1 } },
          { attribute_id: 2, mandatory: false, name: "Colour", attribute_value_list: [], attribute_info: { input_type: 3 } },
          { attribute_id: 3, mandatory: true, name: "Length", attribute_value_list: [], attribute_info: { input_type: 3, attribute_unit_list: ["cm", "mm"] } },
        ],
      },
    ],
  },
};

test("mandatory attributes only, English names, input types and units", () => {
  const a = mandatoryAttrs(tree, 101);
  assert.deepEqual(a.map((x) => [x.id, x.name, x.input]), [[1, "Material", "select"], [3, "Length", "text"]]);
  assert.equal(a[0].values.length, 2);
  assert.deepEqual(a[1].units, ["cm", "mm"]);
  assert.deepEqual(mandatoryAttrs({}, 1), []);
});

test("category paths and enabled checkout channels", () => {
  const all = [
    { category_id: 1, parent_category_id: 0, display_category_name: "Home & Living" },
    { category_id: 2, parent_category_id: 1, display_category_name: "Kitchenware" },
    { category_id: 3, parent_category_id: 2, display_category_name: "Chopping Boards" },
  ];
  assert.deepEqual(categoryPaths(all, [3, 3, 2]), [
    { id: 3, path: "Home & Living › Kitchenware › Chopping Boards" },
    { id: 2, path: "Home & Living › Kitchenware" },
  ]);
  const ch = shopChannels({
    response: {
      logistics_channel_list: [
        { logistics_channel_id: 10, logistics_channel_name: "SPX", enabled: true, mask_channel_id: 0, fee_type: "SIZE_INPUT" },
        { logistics_channel_id: 11, logistics_channel_name: "Off", enabled: false },
        { logistics_channel_id: 12, logistics_channel_name: "Child", enabled: true, mask_channel_id: 10 },
        { logistics_channel_id: 13, logistics_channel_name: "Bulky", enabled: true, fee_type: "SIZE_SELECTION", size_list: [{ size_id: "5", name: "S" }] },
      ],
    },
  });
  assert.deepEqual(ch.map((c) => c.id), [10, 13]);
  assert.deepEqual(ch[1].sizes, [{ id: "5", name: "S" }]);
});

const good: DraftInput = {
  categoryId: 101,
  title: "Bamboo Chopping Board Large with Juice Groove",
  description: "**Strong** bamboo board.\n\n\n\nEasy to clean and kind to knives.",
  price: 34.9,
  stock: 20,
  sku: "BB-L",
  weightKg: 0.8,
  dims: { l: 40, w: 30, h: 2.2 },
  imageIds: ["img1", "img2"],
  attrs: [{ id: 1, valueId: 11 }, { id: 3, text: "40", unit: "cm" }],
  channels: [{ id: 10 }, { id: 13, sizeId: "5" }],
  brand: null,
};

test("problems in plain words", () => {
  const attrs = mandatoryAttrs(tree, 101);
  assert.deepEqual(draftProblems(good, attrs, false), []);
  const bad = draftProblems({ ...good, price: 0, stock: 1.5, weightKg: 0, dims: { l: 0, w: 1, h: 1 }, imageIds: [], channels: [], attrs: [] }, attrs, true);
  assert.ok(bad.includes("Enter a price."));
  assert.ok(bad.includes("Fill in “Material”."));
  assert.ok(bad.includes("Choose a brand."));
  assert.equal(bad.length, 9);
});

test("add_item body: unlisted, no brand, attributes, sizes, plain text", () => {
  const b = addItemBody(good) as Record<string, any>;
  assert.equal(b.item_status, "UNLIST");
  assert.deepEqual(b.brand, { brand_id: 0, original_brand_name: "NoBrand" });
  assert.deepEqual(b.dimension, { package_length: 40, package_width: 30, package_height: 3 });
  assert.deepEqual(b.logistic_info, [{ logistic_id: 10, enabled: true }, { logistic_id: 13, enabled: true, size_id: 5 }]);
  assert.deepEqual(b.attribute_list, [
    { attribute_id: 1, attribute_value_list: [{ value_id: 11 }] },
    { attribute_id: 3, attribute_value_list: [{ value_id: 0, original_value_name: "40", value_unit: "cm" }] },
  ]);
  assert.deepEqual(b.seller_stock, [{ stock: 20 }]);
  assert.equal(b.item_sku, "BB-L");
  assert.equal(b.description, "Strong bamboo board.\n\nEasy to clean and kind to knives.");
  assert.equal(plainDescription("## Title\nText"), "Title\nText");
});
