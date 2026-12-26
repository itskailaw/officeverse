import { errorResponse } from "@/lib/ai/server/guard";
import { getMembership, requireRole } from "@/lib/integrations/store";
import { getAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Everything the workspace owns. Shop logins, push keys and invite codes are left out. */
const TABLES: [string, string][] = [
  ["office_layouts", "*"],
  ["companies", "*"],
  ["departments", "*"],
  ["employees", "*"],
  ["workspace_members", "user_id, role, created_at"],
  ["tasks", "*"],
  ["task_events", "*"],
  ["approvals", "*"],
  ["meetings", "*"],
  ["notifications", "*"],
  ["chat_messages", "*"],
  ["activity_log", "*"],
  ["audit_logs", "*"],
  ["files", "*"],
  ["integrations", "provider, status, shop_id, shop_name, last_success_at, created_at"],
  ["marketplace_orders", "*"],
  ["marketplace_returns", "*"],
  ["marketplace_reviews", "*"],
  ["ad_balance_snapshots", "*"],
  ["packing_emails", "*"],
  ["sync_runs", "*"],
  ["workspace_state", "key, value, updated_at"],
];

/** Owner only: one JSON file with all of the workspace's data (Settings → Data → Download my data). */
export async function GET() {
  try {
    const m = await getMembership();
    requireRole(m, ["owner"]);
    const sb = getAdminSupabase();
    const out: Record<string, unknown> = { exportedAt: new Date().toISOString(), format: "officeverse-export-1" };
    const { data: ws } = await sb.from("workspaces").select("name, timezone, currency, created_at").eq("id", m.workspaceId).maybeSingle();
    out.workspace = ws;
    for (const [table, cols] of TABLES) {
      const rows: unknown[] = [];
      for (let from = 0; from < 200_000; from += 1000) {
        const { data, error } = await sb.from(table).select(cols).eq("workspace_id", m.workspaceId).range(from, from + 999);
        if (error) break; // table not created yet (database update not run)
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      out[table] = rows;
    }
    const day = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(out, null, 1), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="officeverse-data-${day}.json"`, "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
