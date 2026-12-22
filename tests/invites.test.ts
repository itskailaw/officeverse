import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanEmail, inviteLink, inviteMessage, inviteState, maskEmail } from "../lib/data/invites.ts";

test("invite emails are cleaned and checked", () => {
  assert.equal(cleanEmail("  Aisyah@Example.COM "), "aisyah@example.com");
  assert.equal(cleanEmail("not-an-email"), null);
  assert.equal(cleanEmail("a@b"), null);
  assert.equal(cleanEmail("two words@x.com"), null);
});

test("masked email shows only the first letter and the domain", () => {
  assert.equal(maskEmail("aisyah@example.com"), "a•••@example.com");
});

test("invite state", () => {
  const now = Date.parse("2026-12-22T10:00:00Z");
  assert.equal(inviteState({ accepted_at: "2026-12-21T00:00:00Z", expires_at: "2026-12-20T00:00:00Z" }, now), "joined");
  assert.equal(inviteState({ accepted_at: null, expires_at: "2026-12-21T00:00:00Z" }, now), "expired");
  assert.equal(inviteState({ accepted_at: null, expires_at: "2026-12-29T00:00:00Z" }, now), "waiting");
});

test("invite link and message", () => {
  const link = inviteLink("https://example.com", "abc123");
  assert.equal(link, "https://example.com/invite?t=abc123");
  assert.match(inviteMessage("Sarah's Kitchen", link), /Sarah's Kitchen.*https:\/\/example\.com\/invite\?t=abc123/);
});
