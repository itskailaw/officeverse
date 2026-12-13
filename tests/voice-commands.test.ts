import { test } from "node:test";
import assert from "node:assert/strict";
import { afterWake, voiceCommand } from "../lib/office/voice-commands.ts";

const staff = [
  { id: "emp-mkt", name: "Mia Tan" },
  { id: "emp-orders", name: "Farid Osman" },
  { id: "emp-ea", name: "Sophia Chen" },
];

test("wake phrase", () => {
  assert.equal(afterWake("hey office open the dashboard"), "open the dashboard");
  assert.equal(afterWake("Okay, Office, how much did we sell"), "how much did we sell");
  assert.equal(afterWake("Hey Office"), "");
  assert.equal(afterWake("the office is nice"), null);
  assert.equal(afterWake("officer hey"), null);
});

test("commands", () => {
  const c = (t: string) => voiceCommand(t, staff);
  assert.deepEqual(c("open the dashboard"), { kind: "open", target: "dashboard" });
  assert.deepEqual(c("show me the labels"), { kind: "open", target: "labels" });
  assert.deepEqual(c("approvals"), { kind: "open", target: "approvals" });
  assert.deepEqual(c("call Farid"), { kind: "call", id: "emp-orders" });
  assert.deepEqual(c("ask Mia for a Raya campaign idea"), { kind: "ask", id: "emp-mkt", text: "a Raya campaign idea" });
  assert.deepEqual(c("TV mode"), { kind: "tv" });
  assert.deepEqual(c("start the briefing show"), { kind: "show" });
  assert.deepEqual(c("make it night"), { kind: "light", mode: "night" });
  assert.deepEqual(c("how much did we sell today"), { kind: "numbers", text: "how much did we sell today" });
  assert.deepEqual(c("never mind"), { kind: "stop" });
  assert.deepEqual(c("what should we focus on this week"), { kind: "ask", id: null, text: "what should we focus on this week" });
});
