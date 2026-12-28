"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { isAuthLink } from "@/lib/auth/confirm";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  // arriving from an invite link: say which office, and start on "create account" for new people
  const [joining, setJoining] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  // sign-up finished: show a "check your email" screen instead of the form
  const [sentTo, setSentTo] = useState<string | null>(null);
  const signup = mode === "signup";
  useEffect(() => {
    // opened straight from a confirmation email (Supabase sent it here): let the confirm page handle it
    if (isAuthLink(window.location.search, window.location.hash)) return window.location.replace(`/auth/confirm${window.location.search}${window.location.hash}`);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the address once
    if (new URLSearchParams(window.location.search).get("confirmed")) setConfirmed(true);
  }, []);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- "Start free" on the landing page opens sign-up
      if (new URLSearchParams(window.location.search).get("signup")) setMode("signup");
      if (!localStorage.getItem("ov:pending-invite")) return;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved invite once
      setJoining(localStorage.getItem("ov:pending-invite-office") || "an office");
      if (new URLSearchParams(window.location.search).get("invite")) setMode("signup");
    } catch {}
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/reset` });
      setBusy(false);
      // the same answer whether or not the email has an account
      return setMsg(error && !/rate|seconds/i.test(error.message) ? { kind: "error", text: error.message } : error ? { kind: "error", text: "Please wait a minute before asking for another link." } : { kind: "info", text: "If that email has an account, a reset link is on its way. Open it on this device (check Spam if it isn't there in a minute)." });
    }
    const res = mode === "signin" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/confirm` } });
    setBusy(false);
    if (res.error) return setMsg({ kind: "error", text: res.error.message });
    if (mode === "signup" && !res.data.session) return setSentTo(email.trim());
    // a fresh sign-in always gets the "today at a glance" pop-up
    try {
      sessionStorage.removeItem("ov:welcome-seen");
    } catch {}
    router.replace("/office");
  };

  return (
    <div className="relative grid h-dvh place-items-center overflow-hidden bg-[#0b1222] p-4">
      {/* the office, slowly drifting behind the sign-in card */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/login-hero.jpg?v=2" alt="" aria-hidden className="ov-kenburns pointer-events-none absolute inset-0 h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(11,18,34,0.15),rgba(11,18,34,0.75))]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0b1222] to-transparent" />
      <div className="pointer-events-none absolute bottom-6 left-1/2 hidden -translate-x-1/2 text-center text-[#e2e8f0] sm:block">
        <div className="text-[11px] font-semibold uppercase tracking-[0.35em] text-[#7dd3fc]">Your virtual headquarters</div>
        <div className="mt-1 text-sm text-[#cbd5e1]">Your business. Your people. Your universe.</div>
      </div>
      <div className="ov-rise relative w-full max-w-sm rounded-3xl border border-white/40 bg-white/75 p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0f172a]/75">
        <div className="mb-4 flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png?v=2" alt="OfficeVerse" width={32} height={32} className="h-8 w-8" />
          <div className="text-base font-semibold text-slate-900">OfficeVerse</div>
        </div>
        {supabaseConfigured && !sentTo && mode !== "forgot" && (
          <div className="mb-4 grid grid-cols-2 rounded-xl bg-slate-900/5 p-1 text-sm font-semibold dark:bg-white/5">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => (setMode(m), setMsg(null))}
                className={`rounded-lg py-1.5 transition ${mode === m ? "bg-panel text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
        )}
        {supabaseConfigured && !sentTo && (
          <div className="mb-4">
            <div className="text-xl font-bold text-slate-900">{signup ? "Start your office" : mode === "forgot" ? "Reset password" : "Welcome back"}</div>
            <div className="mt-0.5 text-xs text-slate-500">{signup ? "14 days free · no card needed" : mode === "forgot" ? "We'll email you a link" : "Sign in to your office"}</div>
          </div>
        )}
        {confirmed && !joining && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">✅ Email confirmed. Sign in to open your office.</div>
        )}
        {joining && (
          <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900">
            You&apos;re joining <b>{joining}</b>. Use the email the invite was sent to.
          </div>
        )}
        {sentTo ? (
          <div className="text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-3xl">✉️</div>
            <div className="text-xl font-bold text-slate-900">Check your email</div>
            <p className="mt-1 text-sm text-slate-600">
              We sent a link to <b className="break-all">{sentTo}</b>. Open it on this device to start.
            </p>
            <p className="mt-2 text-xs text-slate-500">Not there in a minute? Check Spam.</p>
            <button type="button" className="mt-4 text-xs text-slate-500 hover:underline" onClick={() => (setSentTo(null), setMode("signin"))}>
              Back to sign in
            </button>
          </div>
        ) : supabaseConfigured ? (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            {mode !== "forgot" && (
            <div>
              <div className="flex items-baseline justify-between">
                <Label htmlFor="pw">Password</Label>
                {signup && <span className="text-[11px] text-slate-400">8+ characters</span>}
                {mode === "signin" && (
                  <button type="button" className="text-[11px] text-slate-500 hover:underline" onClick={() => (setMode("forgot"), setMsg(null))}>
                    Forgot password?
                  </button>
                )}
              </div>
              <Input
                id="pw"
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            )}
            {mode === "forgot" && <p className="text-xs text-slate-600">Enter your email and we&apos;ll send you a link to choose a new password.</p>}
            {msg && <p className={`text-xs ${msg.kind === "error" ? "text-red-600" : "text-sky-700"}`}>{msg.text}</p>}
            <Button type="submit" className={`w-full ${signup ? "bg-emerald-600 hover:bg-emerald-700" : ""}`} disabled={busy}>
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "forgot" ? "Send reset link" : "Create my office"}
            </Button>
            {signup && (
              <p className="text-center text-[11px] text-slate-500">
                By signing up you agree to the{" "}
                <Link href="/terms" className="underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="underline">
                  Privacy
                </Link>
                .
              </p>
            )}
            {mode === "forgot" && (
              <button type="button" className="w-full text-center text-xs text-slate-500 hover:underline" onClick={() => (setMode("signin"), setMsg(null))}>
                Back to sign in
              </button>
            )}
          </form>
        ) : (
          <div className="space-y-3 text-sm text-slate-600">
            <p>
              Supabase isn&apos;t configured, so OfficeVerse runs in <b>local mode</b>: everything is stored in this browser and business metrics only appear as
              labelled demo data.
            </p>
            <p className="text-xs text-slate-500">
              Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to enable accounts, cloud sync and realtime.
            </p>
            <Button asChild className="w-full">
              <Link href="/office">Enter the office (local mode)</Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
