"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Loader2, MailWarning } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { confirmLinkState } from "@/lib/auth/confirm";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

type View = { kind: "working" } | { kind: "choose" } | { kind: "done" } | { kind: "expired"; text: string };

/** Where the "reset your password" link lands: choose a new password, or get a fresh link — never an error page. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "working" });
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);

  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const sb = getSupabase();
    const link = confirmLinkState(window.location.search, window.location.hash);
    window.history.replaceState(null, "", "/auth/reset");
    const expired = () => setView({ kind: "expired", text: "This reset link has expired or was already used." });
    (async () => {
      if (!sb) return expired();
      if (link.kind === "error") return setView({ kind: "expired", text: link.text.replace("confirmation link", "reset link") });
      try {
        if (link.kind === "code") await sb.auth.exchangeCodeForSession(link.code).catch(() => null);
        else if (link.kind === "token_hash") await sb.auth.verifyOtp({ token_hash: link.tokenHash, type: "recovery" }).catch(() => null);
        else if (link.kind === "tokens") await sb.auth.setSession({ access_token: link.access, refresh_token: link.refresh }).catch(() => null);
        const { data } = await sb.auth.getSession();
        // signed in (by the link, or already) → choose a new password
        if (data.session) setView({ kind: "choose" });
        else if (link.kind === "none") setView({ kind: "expired", text: "Open the reset link from your email to choose a new password." });
        else expired();
      } catch {
        expired();
      }
    })();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (pw.length < 8) return setErr("Use at least 8 characters.");
    if (pw !== pw2) return setErr("The two passwords don't match.");
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setErr(/different from the old/i.test(error.message) ? "Choose a password different from your old one." : error.message);
    setView({ kind: "done" });
    try {
      sessionStorage.removeItem("ov:welcome-seen");
    } catch {}
    setTimeout(() => router.replace("/office"), 1400);
  };

  const resend = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb || !email.trim()) return;
    setBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/reset` });
    setBusy(false);
    setSent(error ? "Please wait a minute before asking for another link." : "Sent. Open the newest email and tap the link within an hour.");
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
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your link…
          </div>
        )}

        {view.kind === "choose" && (
          <form onSubmit={save} className="space-y-3">
            <KeyRound className="h-10 w-10 text-sky-600" />
            <h1 className="text-xl font-bold text-slate-900">Choose a new password</h1>
            <div>
              <Label htmlFor="pw">New password</Label>
              <Input id="pw" type="password" autoComplete="new-password" minLength={8} required value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
            </div>
            <div>
              <Label htmlFor="pw2">Type it again</Label>
              <Input id="pw2" type="password" autoComplete="new-password" minLength={8} required value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
            {err && <p className="text-xs text-red-600">{err}</p>}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save and open my office
            </Button>
          </form>
        )}

        {view.kind === "done" && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">Password changed</h1>
            <p className="mt-1 text-sm text-slate-600">Opening your office…</p>
          </div>
        )}

        {view.kind === "expired" && (
          <div>
            <MailWarning className="h-10 w-10 text-amber-500" />
            <h1 className="mt-3 text-xl font-bold text-slate-900">This link didn&apos;t work</h1>
            <p className="mt-1 text-sm text-slate-600">{view.text} We can send you a new one.</p>
            <form onSubmit={resend} className="mt-4 space-y-2">
              <Input type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" />
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Send new reset link
              </Button>
              {sent && <p className="text-xs text-slate-600">{sent}</p>}
            </form>
            <Button variant="outline" className="mt-3 w-full" onClick={() => router.replace("/login")}>
              Back to sign in
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
