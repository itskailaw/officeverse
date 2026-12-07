import { test } from "node:test";
import assert from "node:assert/strict";
import { OfficeSim } from "../lib/office/sim.ts";
import { DEFAULT_LAYOUT, applyLayoutMoves } from "../lib/office/layout.ts";

// The office has no restrooms: nobody heads for one, and saved offices lose the old fittings.
test("no restrooms in the plan: staff take a normal break instead", () => {
  const sim = new OfficeSim(DEFAULT_LAYOUT);
  assert.equal(DEFAULT_LAYOUT.rooms.some((r) => r.id === "wc-m" || r.id === "wc-f"), false);
  for (const gender of ["male", "female"] as const) {
    const a = sim.addAgent(`t-${gender}`, "lobby-desk");
    a.gender = gender;
    assert.equal(sim.startRestroom(a.id), false);
  }
});

test("saved offices drop the old restroom fittings", () => {
  const saved = [
    { id: "wc-m-stall", type: "toilet_stall", roomId: "wc-m", x: 2.44, z: 16.6, rot: 0 },
    { id: "wc-f-sign", type: "wc_sign", roomId: "reception", x: 4.4, z: 18.75, rot: 0 },
    { id: "lobby-desk", type: "reception_desk", roomId: "reception", x: 8, z: 21, rot: 0 },
  ];
  assert.deepEqual(applyLayoutMoves(saved).map((f) => f.id), ["lobby-desk"]);
});

test("staff without a gender never pick a restroom", () => {
  const sim = new OfficeSim(DEFAULT_LAYOUT);
  sim.addAgent("x", "lobby-desk");
  assert.equal(sim.startRestroom("x"), false);
});
