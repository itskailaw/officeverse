"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Loader2, MessageCircle, Share2, Trash2, UserPlus, Users } from "lucide-react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { currentWorkspace } from "@/lib/data/sync";
import {
  cleanEmail,
  createInvite,
  inviteLink,
  inviteMessage,
  inviteState,
  listInvites,
  listPeople,
  removePerson,
  revokeInvite,
  ROLE_HINT,
  ROLE_LABEL,
  type Invite,
  type InviteRole,
  type Person,
} from "@/lib/data/invites";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { askConfirm } from "@/lib/confirm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Settings → People: who can open this office, and invite links for new people. */
export function People() {
  const sb = getSupabase();
  const ws = currentWorkspace;
  const toast = useUI((s) => s.toast);
  const office = useOffice((s) => s.companies.find((c) => c.id === "co-wgs")?.name ?? "our office");
  const [people, setPeople] = useState<Person[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("manager");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Invite | null>(null);

  const myRole = people?.find((p) => p.user_id === me)?.role ?? ws?.role ?? null;
  const canManage = myRole === "owner" || myRole === "admin";

  const load = useCallback(async () => {
    if (!sb || !ws) return;
    try {
      const { data: u } = await sb.auth.getUser();
      setMe(u.user?.id ?? null);
      const p = await listPeople(sb, ws.id);
      setPeople(p);
      const mine = p.find((x) => x.user_id === u.user?.id)?.role;
      if (mine === "owner" || mine === "admin") setInvites(await listInvites(sb, ws.id));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPeople([]);
    }
  }, [sb, ws]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads once when the tab opens
    void load();
  }, [load]);

  if (!supabaseConfigured || !sb)
    return <Note>Inviting people needs accounts. Connect Supabase first (see the README), then sign in.</Note>;
  if (!ws) return <Note>Sign in to see who has access to this office.</Note>;

  const link = (t: string) => inviteLink(window.location.origin, t);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanEmail(email);
    if (!clean) return toast("error", "Enter a valid email address.");
    if (people?.some((p) => p.email?.toLowerCase() === clean)) return toast("info", "They already have access.");
    setBusy(true);
    try {
      const inv = await createInvite(sb, ws.id, clean, role);
      // ticks "Invite a teammate" on the getting-started card
      const st = useOffice.getState();
      st.updateSettings({ gettingStarted: { ...st.settings.gettingStarted, invited: true } });
      setFresh(inv);
      setEmail("");
      setInvites((xs) => [inv, ...xs]);
    } catch (err) {
      toast("error", err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (inv: Invite) => {
    try {
      await navigator.clipboard.writeText(link(inv.token));
      toast("success", "Invite link copied.");
    } catch {
      toast("error", "Couldn't copy. Press and hold the link to copy it.");
    }
  };
  const share = async (inv: Invite) => {
    const text = inviteMessage(office, link(inv.token));
    if (navigator.share) await navigator.share({ title: `Join ${office}`, text }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  const revoke = async (inv: Invite) => {
    if (!(await askConfirm({ title: "Cancel this invite?", message: `The link for ${inv.email} stops working.`, confirmLabel: "Cancel invite", danger: true }))) return;
    try {
      await revokeInvite(sb, inv.id);
      setInvites((xs) => xs.filter((x) => x.id !== inv.id));
      if (fresh?.id === inv.id) setFresh(null);
    } catch (err) {
      toast("error", err instanceof Error ? err.message : String(err));
    }
  };
  const remove = async (p: Person) => {
    const self = p.user_id === me;
    const ok = await askConfirm({
      title: self ? "Leave this office?" : `Remove ${p.email}?`,
      message: self ? "You lose access until someone invites you again." : "They lose access right away. Their past work stays in the office.",
      confirmLabel: self ? "Leave" : "Remove",
      danger: true,
    });
    if (!ok) return;
    try {
      await removePerson(sb, ws.id, p.user_id);
      if (self) return window.location.reload();
      setPeople((xs) => xs?.filter((x) => x.user_id !== p.user_id) ?? null);
      toast("success", `${p.email} no longer has access.`);
    } catch (err) {
      toast("error", err instanceof Error ? err.message : String(err));
    }
  };

  const waiting = invites.filter((i) => inviteState(i) !== "joined");

  return (
    <div className="space-y-5">
      {error && <Note tone="warn">{error}</Note>}

      {canManage && (
        <form onSubmit={send} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/60 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <UserPlus className="h-4 w-4 text-sky-600" /> Invite someone
          </div>
          <Input type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="their.email@example.com" aria-label="Email address" />
          <div className="grid gap-2 sm:grid-cols-2">
            {(["manager", "admin"] as InviteRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                aria-pressed={role === r}
                className={cn("rounded-lg border p-2.5 text-left transition-colors", role === r ? "border-sky-500 bg-white ring-1 ring-sky-500" : "border-slate-200 bg-white/60 hover:bg-white")}
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  {role === r && <Check className="h-3.5 w-3.5 text-sky-600" />}
                  {ROLE_LABEL[r]}
                </div>
                <div className="text-[11px] text-slate-500">{ROLE_HINT[r]}</div>
              </button>
            ))}
          </div>
          <Button type="submit" disabled={busy} className="w-full sm:w-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Create invite link
          </Button>
          <p className="text-[11px] text-slate-500">They open the link and sign in with this email. The link works once and expires in 7 days.</p>

          {fresh && (
            <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-xs font-semibold text-emerald-800">Invite ready for {fresh.email}. Send them the link:</div>
              <div className="break-all rounded-md bg-white px-2 py-1.5 font-mono text-[11px] text-slate-700 select-all">{link(fresh.token)}</div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => copy(fresh)}>
                  <Copy className="h-3.5 w-3.5" /> Copy link
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => share(fresh)}>
                  {typeof navigator !== "undefined" && "share" in navigator ? <Share2 className="h-3.5 w-3.5" /> : <MessageCircle className="h-3.5 w-3.5" />} Send via WhatsApp…
                </Button>
              </div>
            </div>
          )}
        </form>
      )}

      <section>
        <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Users className="h-3.5 w-3.5" /> People with access {people && <span className="text-slate-400">{people.length}</span>}
        </h3>
        {!people ? (
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {people.map((p) => {
              const self = p.user_id === me;
              const removable = p.role !== "owner" && (self || myRole === "owner" || (myRole === "admin" && p.role !== "admin"));
              return (
                <li key={p.user_id} className="flex items-center gap-3 px-3 py-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold uppercase text-slate-600">{p.email?.[0] ?? "?"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-slate-800">
                      {p.email} {self && <span className="text-xs text-slate-400">(you)</span>}
                    </div>
                    <div className="text-[11px] text-slate-500">{ROLE_LABEL[p.role] ?? p.role}</div>
                  </div>
                  {removable && (
                    <Button size="sm" variant="ghost" onClick={() => remove(p)} aria-label={self ? "Leave this office" : `Remove ${p.email}`}>
                      {self ? "Leave" : <Trash2 className="h-4 w-4 text-slate-500" />}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {canManage && waiting.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Invites not used yet</h3>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {waiting.map((i) => {
              const state = inviteState(i);
              return (
                <li key={i.id} className="flex items-center gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm text-slate-800">{i.email}</div>
                    <div className={cn("text-[11px]", state === "expired" ? "text-amber-600" : "text-slate-500")}>
                      {ROLE_LABEL[i.role]} · {state === "expired" ? "expired — cancel it and invite again" : `expires ${new Date(i.expires_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}`}
                    </div>
                  </div>
                  {state === "waiting" && (
                    <Button size="sm" variant="ghost" onClick={() => copy(i)} aria-label={`Copy link for ${i.email}`}>
                      <Copy className="h-4 w-4 text-slate-500" />
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => revoke(i)} aria-label={`Cancel invite for ${i.email}`}>
                    <Trash2 className="h-4 w-4 text-slate-500" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!canManage && people && <Note>Only the owner or a partner can invite people.</Note>}
    </div>
  );
}

function Note({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warn" }) {
  return <div className={cn("rounded-xl border p-3 text-xs", tone === "warn" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-50 text-slate-600")}>{children}</div>;
}
