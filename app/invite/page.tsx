"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { PENDING_KEY, previewInvite } from "@/lib/data/invites";
import { Button } from "@/components/ui/button";

/** Landing page for an invite link: says whose office it is, then sends the person to sign in. */
export default function InvitePage() {
  const router = useRouter();
  const [state, setState] = useState<
    { kind: "loading" } | { kind: "bad"; text: string } | { kind: "ok"; office: string; hint: string; signedIn: string | null }
  >({ kind: "loading" });

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("t");
    const sb = getSupabase();
    (async () => {
      if (!token) return setState({ kind: "bad", text: "This link is incomplete. Ask for the invite link again." });
      if (!sb) return setState({ kind: "bad", text: "This OfficeVerse isn't set up for accounts yet." });
      try {
        const p = await previewInvite(sb, token);
        if (!p) return setState({ kind: "bad", text: "This invite link is not valid. Ask for a new one." });
        if (p.status === "used") return setState({ kind: "bad", text: "This invite has already been used. If it was you, just sign in." });
        if (p.status === "expired") return setState({ kind: "bad", text: "This invite has expired. Ask for a new one." });
        // the office accepts it after sign-in (also after confirming a new account by email)
        localStorage.setItem(PENDING_KEY, token);
        localStorage.setItem(`${PENDING_KEY}-office`, p.office);
        const { data } = await sb.auth.getSession();
        setState({ kind: "ok", office: p.office, hint: p.email_hint, signedIn: data.session?.user.email ?? null });
      } catch (e) {
        setState({ kind: "bad", text: e instanceof Error ? e.message : String(e) });
      }
    })();
  }, []);

  const signInFresh = async () => {
    await getSupabase()?.auth.signOut();
    router.push("/login");
  };

  return (
    <div className="grid h-dvh place-items-center bg-[#0b1222] p-4">
      <div className="ov-rise w-full max-w-sm rounded-3xl border border-white/40 bg-white/90 p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl dark:border-white/10 dark:bg-[#0f172a]/90">
        <div className="mb-5 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png?v=2" alt="OfficeVerse" width={40} height={40} className="h-10 w-10" />
          <div className="text-lg font-semibold text-slate-900">OfficeVerse</div>
        </div>
        {!supabaseConfigured || state.kind === "bad" ? (
          <>
            <p className="text-sm text-slate-700">{state.kind === "bad" ? state.text : "This OfficeVerse isn't set up for accounts yet."}</p>
            <Button className="mt-5 w-full" onClick={() => router.push("/login")}>Go to sign in</Button>
          </>
        ) : state.kind === "loading" ? (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your invite…
          </div>
        ) : (
          <>
            <div className="text-xs font-semibold uppercase tracking-wide text-sky-700">You&apos;re invited</div>
            <h1 className="mt-1 text-xl font-bold text-slate-900">Join {state.office}</h1>
            <p className="mt-2 text-sm text-slate-600">
              This invite is for <b>{state.hint}</b>. Sign in with that email, or create an account with it if you&apos;re new.
            </p>
            {state.signedIn ? (
              <div className="mt-5 space-y-2">
                <Button className="w-full" onClick={() => router.push("/office")}>
                  Join as {state.signedIn}
                </Button>
                <Button variant="ghost" className="w-full" onClick={signInFresh}>
                  Use a different account
                </Button>
              </div>
            ) : (
              <Button className="mt-5 w-full" onClick={() => router.push("/login?invite=1")}>
                Continue
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
