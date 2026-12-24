import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmLinkState, isAuthLink } from "../lib/auth/confirm.ts";

test("confirmation links are understood", () => {
  assert.deepEqual(confirmLinkState("?code=abc", ""), { kind: "code", code: "abc" });
  assert.deepEqual(confirmLinkState("?token_hash=t1&type=signup", ""), { kind: "token_hash", tokenHash: "t1", type: "signup" });
  assert.deepEqual(confirmLinkState("", "#access_token=a&refresh_token=r&type=signup"), { kind: "tokens", access: "a", refresh: "r" });
  assert.equal(confirmLinkState("", "").kind, "none");
});

test("expired or reused links become a friendly message", () => {
  const e = confirmLinkState("", "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired");
  assert.equal(e.kind, "error");
  assert.match((e as { text: string }).text, /expired or was already used/);
  const other = confirmLinkState("?error=server_error&error_description=Something+broke", "");
  assert.deepEqual(other, { kind: "error", text: "Something broke." });
});

test("the shop's own return links are not mistaken for email links", () => {
  assert.equal(isAuthLink("?shopee=connected", ""), false);
  assert.equal(isAuthLink("?shopee=error&message=Denied", ""), false);
  assert.equal(isAuthLink("?nointro&debug=1", ""), false);
  assert.equal(isAuthLink("?code=x", ""), true);
});

import { isRecoveryLink } from "../lib/auth/confirm.ts";
test("password-reset links are told apart from sign-up links", () => {
  assert.equal(isRecoveryLink("?token_hash=t&type=recovery", ""), true);
  assert.equal(isRecoveryLink("", "#access_token=a&refresh_token=r&type=recovery"), true);
  assert.equal(isRecoveryLink("?token_hash=t&type=signup", ""), false);
  assert.equal(isRecoveryLink("?code=x", ""), false);
});
