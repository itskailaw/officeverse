// Inviting people into an office (see supabase/migrations/0009_invites.sql).
// Pure helpers at the top; the Supabase calls take the client as an argument.
import type { SupabaseClient } from "@supabase/supabase-js";

export type InviteRole = "admin" | "manager";
export const ROLE_LABEL: Record<string, string> = { owner: "Owner", admin: "Partner", manager: "Staff", viewer: "Viewer" };
export const ROLE_HINT: Record<InviteRole, string> = {
  admin: "Full access, connects shops and invites people",
  manager: "Works in the office: orders, staff, stock and tasks",
};

export interface Invite {
  id: string;
  email: string;
  role: InviteRole;
  token: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
}
export interface Person {
  user_id: string;
  email: string;
  role: string;
  joined: string;
}

export const PENDING_KEY = "ov:pending-invite";

export function cleanEmail(raw: string): string | null {
  const e = raw.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
}

export function maskEmail(e: string): string {
  const at = e.indexOf("@");
  return at > 0 ? `${e[0]}•••${e.slice(at)}` : e;
}

export function inviteState(i: Pick<Invite, "accepted_at" | "expires_at">, now = Date.now()): "joined" | "expired" | "waiting" {
  return i.accepted_at ? "joined" : Date.parse(i.expires_at) < now ? "expired" : "waiting";
}

export const inviteLink = (origin: string, token: string) => `${origin}/invite?t=${encodeURIComponent(token)}`;

/** What to say in WhatsApp / the share sheet. */
export const inviteMessage = (office: string, link: string) =>
  `You're invited to join ${office} on OfficeVerse, our virtual office. Open this link and sign in with this email address to join (it works once and expires in 7 days): ${link}`;

const friendly = (m: string) =>
  /workspace_invites|invite_preview|accept_invite|workspace_people|schema cache|does not exist/i.test(m)
    ? "Invites aren't set up yet: run supabase/migrations/0009_invites.sql in the Supabase SQL Editor."
    : m;
const fail = (e: { message: string } | null) => {
  if (e) throw new Error(friendly(e.message));
};

export async function myRole(sb: SupabaseClient, ws: string): Promise<string | null> {
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const { data } = await sb.from("workspace_members").select("role").eq("workspace_id", ws).eq("user_id", u.user.id).maybeSingle();
  return (data?.role as string) ?? null;
}

export async function listPeople(sb: SupabaseClient, ws: string): Promise<Person[]> {
  const { data, error } = await sb.rpc("workspace_people", { p_ws: ws });
  fail(error);
  return (data ?? []) as Person[];
}

export async function listInvites(sb: SupabaseClient, ws: string): Promise<Invite[]> {
  const { data, error } = await sb.from("workspace_invites").select("id,email,role,token,created_at,expires_at,accepted_at").eq("workspace_id", ws).order("created_at", { ascending: false }).limit(50);
  fail(error);
  return (data ?? []) as Invite[];
}

export async function createInvite(sb: SupabaseClient, ws: string, email: string, role: InviteRole): Promise<Invite> {
  const { data, error } = await sb.from("workspace_invites").insert({ workspace_id: ws, email, role }).select("id,email,role,token,created_at,expires_at,accepted_at").single();
  fail(error);
  return data as Invite;
}

export async function revokeInvite(sb: SupabaseClient, id: string) {
  const { error } = await sb.from("workspace_invites").delete().eq("id", id);
  fail(error);
}

export async function removePerson(sb: SupabaseClient, ws: string, userId: string) {
  const { error } = await sb.rpc("remove_person", { p_ws: ws, p_user: userId });
  fail(error);
}

export async function previewInvite(sb: SupabaseClient, token: string): Promise<{ office: string; email_hint: string; status: string } | null> {
  const { data, error } = await sb.rpc("invite_preview", { p_token: token });
  fail(error);
  return ((data ?? []) as { office: string; email_hint: string; status: string }[])[0] ?? null;
}

export async function acceptInvite(sb: SupabaseClient, token: string): Promise<string> {
  const { data, error } = await sb.rpc("accept_invite", { p_token: token });
  fail(error);
  return data as string;
}
