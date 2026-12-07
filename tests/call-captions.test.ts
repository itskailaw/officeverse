import { test } from "node:test";
import assert from "node:assert/strict";
import { captionLines, captionText, lineAt } from "../lib/office/call-captions.ts";

test("captions drop markdown and links", () => {
  assert.equal(captionText("**Sales** are up. See [the report](https://x.y)\n- 3 parcels"), "Sales are up. See the report 3 parcels");
});

test("lines break at sentences and stay short", () => {
  const t = "Morning boss! We shipped 40 parcels. " + "This is a very long sentence that keeps going and going well past the limit for one caption line on screen.";
  const lines = captionLines(t, 60);
  assert.equal(lines[0].text, "Morning boss!");
  assert.equal(lines[1].text, "We shipped 40 parcels.");
  assert.ok(lines.every((l) => l.text.length <= 60));
  assert.equal(t.slice(lines[1].start, lines[1].start + 2), "We");
});

test("lineAt follows the spoken character", () => {
  const lines = captionLines("One. Two. Three.");
  assert.equal(lineAt(lines, 0), 0);
  assert.equal(lineAt(lines, 6), 1);
  assert.equal(lineAt(lines, 50), 2);
});
