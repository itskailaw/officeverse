import { test } from "node:test";
import assert from "node:assert/strict";
import { festiveTheme } from "../lib/office/festive.ts";

test("festive outfits follow the Malaysian calendar", () => {
  const at = (d: string) => new Date(`${d}T10:00:00+08:00`);
  assert.equal(festiveTheme(at("2026-08-24")), null);
  assert.equal(festiveTheme(at("2027-02-07")), "cny");
  assert.equal(festiveTheme(at("2026-03-26")), "raya");
  assert.equal(festiveTheme(at("2026-03-27")), null);
  assert.equal(festiveTheme(at("2026-11-09")), "deepavali");
  assert.equal(festiveTheme(at("2026-11-20")), null);
});

import { decorTheme } from "../lib/office/festive.ts";
test("decorations go up before festivals and come down after", () => {
  const at = (d: string) => new Date(`${d}T10:00:00+08:00`);
  assert.equal(decorTheme(at("2026-03-10")), "raya"); // 10 days before Raya
  assert.equal(decorTheme(at("2026-04-15")), "raya"); // still Syawal
  assert.equal(decorTheme(at("2026-05-01")), null);
  assert.equal(decorTheme(at("2026-02-10")), "cny");
  assert.equal(decorTheme(at("2026-08-31")), "merdeka");
  assert.equal(decorTheme(at("2026-12-20")), "christmas");
  assert.equal(decorTheme(at("2026-11-05")), "deepavali");
  assert.equal(decorTheme(at("2026-07-01")), null);
});

import { applyLayoutMoves } from "../lib/office/layout.ts";
test("saved offices: the old CEO-suite tribute becomes neutral pieces", () => {
  const out = applyLayoutMoves([
    { id: "ceo-trophies", type: "kobe_cabinet", x: 45, z: 0.4, label: "Rest at the end, not in the middle." },
    { id: "ceo-jersey-8", type: "jersey_frame", x: 41.6, z: 0.12, color: "8" },
    { id: "ceo-jersey-24", type: "jersey_frame", x: 48.4, z: 0.12, color: "24" },
  ] as { id: string; type: string; x: number; z: number; label?: string; color?: string }[]);
  assert.equal(out[0].type, "showcase_cabinet");
  assert.equal(out[0].label, "Small steps, every day.");
  assert.deepEqual([out[1].color, out[2].color], ["1", "10"]);
});
