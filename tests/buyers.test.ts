import { test } from "node:test";
import assert from "node:assert/strict";
import { buyerSummary, geoOf, normState, stateFromPostcode } from "../lib/data/buyers.ts";

test("postcodes map to states", () => {
  assert.equal(stateFromPostcode("47500"), "Selangor");
  assert.equal(stateFromPostcode("50450"), "Kuala Lumpur");
  assert.equal(stateFromPostcode("81300"), "Johor");
  assert.equal(stateFromPostcode("88000"), "Sabah");
  assert.equal(stateFromPostcode("93350"), "Sarawak");
  assert.equal(stateFromPostcode("10200"), "Penang");
  assert.equal(stateFromPostcode("62000"), "Putrajaya");
  assert.equal(stateFromPostcode("abc"), null);
});

test("state names are tidied; masked values are dropped", () => {
  assert.equal(normState("Pulau Pinang"), "Penang");
  assert.equal(normState("W.P. Kuala Lumpur"), "Kuala Lumpur");
  assert.equal(normState("****"), null);
  assert.deepEqual(geoOf({ state: "Selangor", city: "petaling jaya", postcode: "46000" }), { state: "Selangor", city: "Petaling Jaya", postcode: "46000" });
  assert.equal(geoOf({ state: "***", city: "***", postcode: "" }), null);
});

test("summary by state, city, east share and repeat buyers", () => {
  const rows = [
    { amount: 50, geo: { state: "Selangor", city: "Shah Alam", postcode: "40000" }, buyer: "a", items: [{ name: "Board", qty: 1 }] },
    { amount: 30, geo: { state: "Selangor", city: "Shah Alam", postcode: "40000" }, buyer: "a", items: [{ name: "Board", qty: 2 }] },
    { amount: 100, geo: { state: "Sabah", city: "Kota Kinabalu", postcode: "88000" }, buyer: "b" },
    { amount: 20, geo: null, buyer: "c" },
  ];
  const s = buyerSummary(rows);
  assert.equal(s.orders, 4);
  assert.equal(s.located, 3);
  assert.equal(s.states[0].state, "Selangor");
  assert.equal(s.states[0].avg, 40);
  assert.equal(s.states[0].top, "Board");
  assert.ok(Math.abs((s.eastShare ?? 0) - 1 / 3) < 1e-9);
  assert.equal(s.cities[0].city, "Shah Alam");
  assert.equal(s.repeatShare, null); // too few buyers to say
});
