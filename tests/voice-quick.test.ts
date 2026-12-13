import { test } from "node:test";
import assert from "node:assert/strict";
import { quickAnswer, quickIntent, spoken } from "../lib/office/voice-quick.ts";

const f = {
  today: { revenue: 1234.4, orders: 12 },
  yesterday: { revenue: 900, orders: 8 },
  monthToDate: { revenue: 25000, orders: 300 },
  target: 50000,
  toPack: { readyToShip: 3, processed: 20, urgent: 2 },
  adsBalance: 32,
  approvals: 1,
};

test("intents", () => {
  assert.equal(quickIntent("How much did we sell today?"), "sales");
  assert.equal(quickIntent("berapa jualan hari ini"), "sales");
  assert.equal(quickIntent("how many parcels to ship"), "parcels");
  assert.equal(quickIntent("any urgent orders?"), "urgent");
  assert.equal(quickIntent("what's the shopee ad balance"), "ads");
  assert.equal(quickIntent("anything pending for me"), "approvals");
  assert.equal(quickIntent("how are we doing this month"), "month");
  assert.equal(quickIntent("ask Mia for a Raya campaign idea"), null);
  assert.equal(quickIntent("tell me a joke"), null);
});

test("answers", () => {
  assert.equal(quickAnswer("sales today", f), "Today you've sold RM 1,234 from 12 orders. Yesterday was RM 900.");
  assert.match(quickAnswer("parcels", f)!, /23 parcels to pack: 3 still to arrange and 20 ready to ship\. 2 must go out today/);
  assert.equal(quickAnswer("urgent", f), "2 parcels must go out today.");
  assert.match(quickAnswer("ad balance", f)!, /RM 32\. That's low/);
  assert.equal(quickAnswer("approvals", f), "You have 1 approval waiting. Open OfficeVerse or Telegram to decide.");
  assert.match(quickAnswer("this month", f)!, /RM 25,000 from 300 orders\. That's 50% of your target/);
  assert.equal(quickAnswer("sales today", { ...f, today: { revenue: 0, orders: 0 } }), "No sales yet today. Yesterday was RM 900.");
  assert.equal(quickAnswer("tell me a joke", f), null);
  assert.equal(quickAnswer("sales", { today: null }), null);
});

test("spoken strips markdown and emoji", () => {
  assert.equal(spoken("**Hi** 👋 [link](http://x)\n- one\n- two"), "Hi link one two");
});
