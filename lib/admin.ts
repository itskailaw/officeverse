import "server-only";
import { getAdminSupabase } from "@/lib/supabase/admin";

/** The people who run OfficeVerse (you), from ADMIN_EMAILS in Vercel: comma-separated sign-in emails. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(/[,;\s]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}
export const isAdminEmail = (email: string | null | undefined) => !!email && adminEmails().includes(email.toLowerCase());

/** The workspace owner's sign-in email. */
export async function ownerEmail(ws: string): Promise<string | null> {
  const sb = getAdminSupabase();
  const { data } = await sb.from("workspace_members").select("user_id").eq("workspace_id", ws).eq("role", "owner").limit(1);
  const id = data?.[0]?.user_id as string | undefined;
  if (!id) return null;
  const { data: u } = await sb.auth.admin.getUserById(id);
  return u.user?.email ?? null;
}

/**
 * Is this workspace run by an OfficeVerse admin (so setup messages may mention Vercel, keys and cron)?
 * Until ADMIN_EMAILS is set every workspace counts as yours, so nothing changes for you.
 */
export async function isOperatorWorkspace(ws: string): Promise<boolean> {
  if (!adminEmails().length) return true;
  return isAdminEmail(await ownerEmail(ws).catch(() => null));
}
