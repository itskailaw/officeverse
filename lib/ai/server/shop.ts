// Who the AI staff work for: the owner's shop from the setup wizard, or the original description
// for offices set up before the wizard existed.

import { getAdminSupabase } from "@/lib/supabase/admin";
import { shopLine, type BusinessProfile } from "@/lib/data/setup";

export const DEFAULT_SHOP = "Water Guardian Solution (MDBC water filters and replacement cartridges, sold on Shopee and Lazada Malaysia)";

export const shopFromSettings = (settings: unknown): string => shopLine((settings as { profile?: BusinessProfile } | null)?.profile, DEFAULT_SHOP);

/** Server-side, with the service role: the shop description for one workspace. */
export async function shopForWorkspace(ws: string): Promise<string> {
  try {
    const { data } = await getAdminSupabase().from("office_layouts").select("settings").eq("workspace_id", ws).maybeSingle();
    return shopFromSettings(data?.settings);
  } catch {
    return DEFAULT_SHOP;
  }
}
