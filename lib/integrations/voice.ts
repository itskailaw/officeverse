import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/ai/server/guard";
import { liveSummary } from "./summary";
import { cachedSummary } from "./summary-cache";
import { askStaffByVoice } from "./telegram-office";
import { quickAnswer, quickIntent, spoken } from "@/lib/office/voice-quick";

/**
 * Siri / voice keys. A key is shown once when created; only its SHA-256 hash is stored
 * (workspace_state, key "voicekey:<hash>"), so a database leak doesn't leak working keys.
 */
const PREFIX = "voicekey:";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export interface VoiceKeyInfo {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
}

export async function createVoiceKey(ws: string, label: string) {
  const token = `ovv_${randomBytes(24).toString("base64url")}`;
  const h = hash(token);
  const value = { label: label.slice(0, 40) || "Siri", createdAt: new Date().toISOString(), lastUsedAt: null };
  const { error } = await getAdminSupabase().from("workspace_state").insert({ workspace_id: ws, key: PREFIX + h, value });
  if (error) throw new Error(/relation|does not exist/i.test(error.message) ? "Run the 0008 database update in Supabase first." : error.message);
  return { token, info: { id: h.slice(0, 10), ...value } as VoiceKeyInfo };
}

export async function listVoiceKeys(ws: string): Promise<VoiceKeyInfo[]> {
  const { data } = await getAdminSupabase().from("workspace_state").select("key, value").eq("workspace_id", ws).like("key", `${PREFIX}%`);
  return (data ?? [])
    .map((r) => ({ id: String(r.key).slice(PREFIX.length, PREFIX.length + 10), ...(r.value as Omit<VoiceKeyInfo, "id">) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function revokeVoiceKey(ws: string, id: string) {
  if (!/^[0-9a-f]{10}$/.test(id)) return false;
  const { error } = await getAdminSupabase().from("workspace_state").delete().eq("workspace_id", ws).like("key", `${PREFIX}${id}%`);
  return !error;
}

/** The workspace a voice key belongs to (and note when it was used), or null. */
export async function workspaceForVoiceKey(token: string): Promise<string | null> {
  if (!/^ovv_[\w-]{20,60}$/.test(token)) return null;
  const sb = getAdminSupabase();
  const key = PREFIX + hash(token);
  const { data } = await sb.from("workspace_state").select("workspace_id, value").eq("key", key).maybeSingle();
  if (!data) return null;
  await sb
    .from("workspace_state")
    .update({ value: { ...(data.value as object), lastUsedAt: new Date().toISOString() }, updated_at: new Date().toISOString() })
    .eq("workspace_id", data.workspace_id)
    .eq("key", key);
  return data.workspace_id as string;
}

/** Answer a spoken question: numbers instantly when possible, otherwise the right staff member. */
export async function answerVoice(ws: string, q: string): Promise<string> {
  const question = q.trim().slice(0, 500);
  if (!question) return "I didn't catch that. Try again?";
  const sb = getAdminSupabase();
  if (quickIntent(question)) {
    const [s, appr, lay] = await Promise.all([
      cachedSummary(ws, () => liveSummary(sb, ws, { serviceRole: true })).catch(() => null),
      sb.from("approvals").select("id", { count: "exact", head: true }).eq("workspace_id", ws).eq("status", "pending"),
      sb.from("office_layouts").select("settings").eq("workspace_id", ws).maybeSingle(),
    ]);
    const target = Number((lay.data?.settings as { salesTarget?: number } | null)?.salesTarget) || null;
    const quick = quickAnswer(question, {
      today: s?.today ?? null,
      yesterday: s?.yesterday ?? null,
      monthToDate: s?.monthToDate ?? null,
      target,
      toPack: s?.toPack ?? null,
      adsBalance: s?.ads.shopee?.balance ?? null,
      approvals: appr.count ?? null,
    });
    if (quick) return quick;
  }
  rateLimit(`voice:${ws}`);
  const r = await askStaffByVoice(ws, question);
  return spoken(r.name === "OfficeVerse" ? r.reply : `${r.name.split(" ")[0]} says: ${r.reply}`);
}
