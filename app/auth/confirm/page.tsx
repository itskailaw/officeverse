"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { confirmLinkState, isRecoveryLink } from "@/lib/auth/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type View =
  | { kind: "working" }
  | { kind: "in" } // confirmed and signed in
  | { kind: "confirmed" } // confirmed, but this browser isn't signed in (e.g. opened on another device)
  | { kind: "expired"; text: string };

/** Where the "confirm your email" link lands: signs the person in, or explains what to do — never an error page. */
export default function ConfirmPage() {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "working" });
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ran = useRef(false);
  useEffect(() => {
    // read the link once (the address bar is tidied right after)
    if (ran.current) return;
    ran.current = true;
    // a password-reset link that landed here: the reset page asks for the new password
    if (isRecoveryLink(window.location.search, window.location.hash)) return window.location.replace(`/auth/reset${window.location.search}${window.location.hash}`);
    const sb = getSupabase();
    const link = confirmLinkState(window.location.search, window.location.hash);
    // tidy the address bar (the link's codes shouldn't stay in history)
    window.history.replaceState(null, "", "/auth/confirm");
    (async () => {
      if (!sb) return setView({ kind: "confirmed" });
      if (link.kind === "error") return setView({ kind: "expired", text: link.text });
      try {
        if (link.kind === "code") {
          // the client may already have swapped the code itself; the email is confirmed either way
          await sb.auth.exchangeCodeForSession(link.code).catch(() => null);
        } else if (link.kind === "token_hash") {
          const { error } = await sb.auth.verifyOtp({ token_hash: link.tokenHash, type: link.type });
          if (error && !(await sb.auth.getSession()).data.session) return setView({ kind: "expired", text: "This confirmation link has expired or was already used." });
        } else if (link.kind === "tokens") {
          await sb.auth.setSession({ access_token: link.access, refresh_token: link.refresh }).catch(() => null);
        }
        const { data } = await sb.auth.getSession();
        if (!data.session) return setView({ kind: "confirmed" });
        setView({ kind: "in" });
        try {
          sessionStorage.removeItem("ov:welcome-seen");
        } catch {}
        setTimeout(() => router.replace("/office"), 1200);
      } catch {
        setView({ kind: "confirmed" });
      }
    })();
  }, [router]);

  const resend = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb || !email.trim()) return;
    setBusy(true);
    const { error } = await sb.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/confirm` } });
    setBusy(false);
    setSent(error ? error.message : "Sent. Open the newest email and tap the link within an hour.");
  };

  return (
    <div className="grid h-dvh place-items-center bg-[#0b1222] p-4">
      <div className="ov-rise w-full max-w-sm rounded-3xl border border-white/40 bg-white/90 p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0f172a]/90">
        <div className="mb-5 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png?v=2" alt="OfficeVerse" width={40} height={40} className="h-10 w-10" />
          <div className="text-lg font-semibold text-slate-900">OfficeVerse</div>
        </div>

        {view.kind === "working" && (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Confirming your email…
          </div>
        )}

        {view.kind === "in" && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">Email confirmed</h1>
            <p className="mt-1 text-sm text-slate-600">Opening your office…</p>
          </div>
        )}

        {view.kind === "confirmed" && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">Email confirmed</h1>
            <p className="mt-1 text-sm text-slate-600">Your account is ready. Sign in with your email and password to open your office.</p>
            <Button className="mt-5 w-full" onClick={() => router.replace("/login?confirmed=1")}>
              Sign in
            </Button>
          </div>
        )}

        {view.kind === "expired" && (
          <div>
            <MailWarning className="h-10 w-10 text-amber-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">This link didn&apos;t work</h1>
            <p className="mt-1 text-sm text-slate-600">{view.text} If you already confirmed, just sign in. Otherwise we can send a new link.</p>
            <Button className="mt-4 w-full" onClick={() => router.replace("/login")}>
              Sign in
            </Button>
            <form onSubmit={resend} className="mt-4 space-y-2 border-t border-slate-200 pt-4">
              <div className="text-xs font-semibold text-slate-700">Send a new confirmation email</div>
              <Input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" />
              <Button type="submit" variant="outline" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send new link
              </Button>
              {sent && <p className="text-xs text-slate-600">{sent}</p>}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
