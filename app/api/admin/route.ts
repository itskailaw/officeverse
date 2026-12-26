import { NextResponse } from "next/server";
import { errorResponse, HttpError } from "@/lib/ai/server/guard";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { adminEmails, isAdminEmail } from "@/lib/admin";
import { access, monthKey, type BillingRecord, type Meter } from "@/lib/billing/plans";
import { billingEnabled, setComp } from "@/lib/billing/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function requireAdmin() {
  const sb = await getServerSupabase();
  const { data } = sb ? await sb.auth.getUser() : { data: { user: null } };
  if (!data.user) throw new HttpError(401, "Please sign in.");
  if (!adminEmails().length) throw new HttpError(403, "Add your sign-in email to ADMIN_EMAILS in Vercel (Settings → Environment Variables), then redeploy.");
  if (!isAdminEmail(data.user.email)) throw new HttpError(403, "This page is for OfficeVerse admins.");
}

/** Every workspace: owner, shops, plan, this month's use, last activity. Admins only. */
export async function GET() {
  try {
    await requireAdmin();
    const sb = getAdminSupabase();
    const month = monthKey();
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const [ws, users, integ, state, layouts, orders] = await Promise.all([
      sb.from("workspaces").select("id, name, owner_id, created_at").order("created_at", { ascending: false }).limit(1000),
      sb.auth.admin.listUsers({ perPage: 1000 }),
      sb.from("integrations").select("workspace_id, provider, status, shop_name, last_success_at"),
      sb.from("workspace_state").select("workspace_id, key, value, updated_at").in("key", ["billing", `usage:${month}`]),
      sb.from("office_layouts").select("workspace_id, settings, updated_at"),
      sb.from("marketplace_orders").select("workspace_id").gte("ordered_at", since).limit(50000),
    ]);
    if (ws.error) throw new HttpError(500, ws.error.message);
    const email = new Map((users.data?.users ?? []).map((u) => [u.id, { email: u.email ?? "", lastSignIn: u.last_sign_in_at ?? null }]));
    const orders7 = new Map<string, number>();
    for (const o of orders.data ?? []) orders7.set(o.workspace_id as string, (orders7.get(o.workspace_id as string) ?? 0) + 1);
    const rows = (ws.data ?? []).map((w) => {
      const st = (state.data ?? []).filter((s) => s.workspace_id === w.id);
      const billing = (st.find((s) => s.key === "billing")?.value ?? null) as BillingRecord | null;
      const used = (st.find((s) => s.key === `usage:${month}`)?.value ?? {}) as Partial<Record<Meter, number>>;
      const lay = (layouts.data ?? []).find((l) => l.workspace_id === w.id);
      const profile = (lay?.settings as { profile?: { shop?: { name?: string } } } | null)?.profile;
      const owner = email.get(w.owner_id as string);
      const a = access(billing, w.created_at as string);
      return {
        id: w.id,
        name: profile?.shop?.name || w.name,
        owner: owner?.email ?? "",
        admin: isAdminEmail(owner?.email),
        created: w.created_at,
        lastSignIn: owner?.lastSignIn ?? null,
        lastSaved: lay?.updated_at ?? null,
        shops: (integ.data ?? []).filter((i) => i.workspace_id === w.id).map((i) => ({ provider: i.provider, status: i.status, name: i.shop_name, lastSync: i.last_success_at })),
        orders7: orders7.get(w.id as string) ?? 0,
        plan: a.plan.id,
        state: a.state,
        daysLeft: a.daysLeft,
        stripeStatus: billing?.status ?? null,
        used,
      };
    });
    return NextResponse.json({ rows, month, billing: billingEnabled() }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}

/** { action: "comp", workspaceId, comp } — free use on or off. */
export async function POST(req: Request) {
  try {
    await requireAdmin();
    const b = (await req.json().catch(() => ({}))) as { action?: string; workspaceId?: string; comp?: boolean };
    if (b.action !== "comp" || !b.workspaceId) throw new HttpError(400, "Unknown action.");
    await setComp(b.workspaceId, !!b.comp);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
