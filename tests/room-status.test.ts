import { test } from "node:test";
import assert from "node:assert/strict";
import { roomStatus, towerFill } from "../lib/office/room-status.ts";

test("room glow follows the live figures", () => {
  assert.deepEqual(roomStatus({}), {});
  const s = roomStatus({ pack: { toProcess: 2, urgent: 1 }, artides: { overdue: 0, followUps: 2 }, amare: { overdue: 0, dueSoon: 0 }, margin: 15, adsBalance: 8, approvals: 2 });
  assert.deepEqual(s, { wgs: "red", warehouse: "red", artides: "amber", amare: "green", finance: "amber", marketing: "red", ceo: "amber" });
  assert.equal(roomStatus({ pack: { toProcess: 0, urgent: 0 }, lowStock: 3 }).wgs, "amber");
  assert.equal(roomStatus({ pack: { toProcess: 0, urgent: 0 } }).warehouse, "green");
  assert.equal(roomStatus({ margin: 25 }).finance, "green");
});

test("sales tower fill", () => {
  assert.deepEqual(towerFill(25000, 50000), { fill: 0.5, hit: false });
  assert.deepEqual(towerFill(60000, 50000), { fill: 1, hit: true });
  assert.deepEqual(towerFill(100, 0), { fill: 0, hit: false });
});
