// Reads what Supabase put on the "confirm your email" link (pure — unit-tested).
// PKCE links bring ?code=, custom email templates ?token_hash=&type=, older links #access_token=,
// and expired or reused links ?error=…&error_code=otp_expired (or the same in the #hash).

export type EmailOtpType = "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "email";

export type ConfirmLink =
  | { kind: "code"; code: string }
  | { kind: "token_hash"; tokenHash: string; type: EmailOtpType }
  | { kind: "tokens"; access: string; refresh: string }
  | { kind: "error"; text: string }
  | { kind: "none" };

const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

export function confirmLinkState(search: string, hash: string): ConfirmLink {
  const q = new URLSearchParams(search.replace(/^\?/, ""));
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  const get = (k: string) => q.get(k) ?? h.get(k);
  const err = get("error_code") ?? get("error");
  if (err) {
    const desc = (get("error_description") ?? "").replace(/\+/g, " ");
    if (/expired|otp_expired/i.test(err + desc)) return { kind: "error", text: "This confirmation link has expired or was already used." };
    return { kind: "error", text: desc ? `${desc.replace(/\.?$/, ".")}` : "This confirmation link isn't valid." };
  }
  const code = q.get("code");
  if (code) return { kind: "code", code };
  const th = q.get("token_hash");
  const type = q.get("type") as EmailOtpType | null;
  if (th) return { kind: "token_hash", tokenHash: th, type: type && TYPES.includes(type) ? type : "signup" };
  const access = h.get("access_token");
  const refresh = h.get("refresh_token");
  if (access && refresh) return { kind: "tokens", access, refresh };
  return { kind: "none" };
}

/** True when a page was opened from an auth email link (so it should hand over to /auth/confirm). */
export const isAuthLink = (search: string, hash: string) => confirmLinkState(search, hash).kind !== "none";

/** True when the link is a password-reset ("recovery") link, wherever it landed. */
export function isRecoveryLink(search: string, hash: string): boolean {
  const q = new URLSearchParams(search.replace(/^\?/, ""));
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  return (q.get("type") ?? h.get("type")) === "recovery";
}
