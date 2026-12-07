import { test } from "node:test";
import assert from "node:assert/strict";
import { applyStyle, styleOf, STYLE_IDS } from "../lib/office/styles.ts";

test("every style sets the wall, trim and wood colours", () => {
  for (const id of STYLE_IDS) {
    const p = applyStyle(id);
    assert.equal(p.officeStyle, id);
    assert.match(p.wallColor!, /^#[0-9a-f]{6}$/);
    assert.match(p.accentColor!, /^#[0-9a-f]{6}$/);
    assert.match(p.floorWood!, /^#[0-9a-f]{6}$/);
  }
});

test("night city switches the lights to night; others leave lighting alone", () => {
  assert.equal(applyStyle("nightcity").lighting, "night");
  assert.equal(applyStyle("tropical").lighting, undefined);
});

test("unknown or missing style falls back to classic", () => {
  assert.equal(styleOf(undefined).label, "Classic");
  assert.equal(styleOf("nope").label, "Classic");
});
