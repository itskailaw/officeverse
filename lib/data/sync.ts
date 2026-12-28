"use client";

// Mirrors the local store to Supabase (when configured and signed in).
// Local state stays the source of truth for the UI; writes are diffed per
// entity and upserted in the background. RLS scopes everything to the
// signed-in user's workspace.

import type { SupabaseClient } from "@supabase/supabase-js";
import { useOffice, type OfficeData } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { applyLayoutMoves, LAYOUT_VERSION } from "@/lib/office/layout";
import { defaultFurniture, missingDefaults } from "@/lib/data/setup";
import { acceptInvite, PENDING_KEY } from "./invites";

const COLLECTIONS = {
  companies: "companies",
  departments: "departments",
  employees: "employees",
  tasks: "tasks",
  meetings: "meetings",
  notifications: "notifications",
  audit: "audit_logs",
  activity: "activity_log",
  approvals: "approvals",
  chatMessages: "chat_messages",
} as const;
type Coll = keyof typeof COLLECTIONS;

const snake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function toRow(obj: Record<string, unknown>, workspaceId: string) {
  const row: Record<string, unknown> = { workspace_id: workspaceId };
  for (const [k, v] of Object.entries(obj)) row[snake(k)] = v ?? null;
  return row;
}
function fromRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) if (k !== "workspace_id") out[camel(k)] = v;
  return out as T;
}

/** Find (or create) the signed-in user's workspace. */
/** Accept an invite opened before sign-in (saved by the /invite page). Returns a message for the toast. */
export async function acceptPendingInvite(sb: SupabaseClient): Promise<{ ok: boolean; text: string } | null> {
  let token: string | null = null;
  try {
    token = localStorage.getItem(PENDING_KEY);
  } catch {}
  if (!token) return null;
  try {
    await acceptInvite(sb, token);
    return { ok: true, text: "You've joined the office. Welcome!" };
  } catch (e) {
    return { ok: false, text: e instanceof Error ? e.message : String(e) };
  } finally {
    try {
      localStorage.removeItem(PENDING_KEY);
    } catch {}
  }
}

export async function ensureWorkspace(sb: SupabaseClient): Promise<string> {
  const { data: user } = await sb.auth.getUser();
  if (!user.user) throw new Error("Not signed in");
  // the newest membership wins, so someone who accepts an invite lands in that office
  const { data: m, error } = await sb.from("workspace_members").select("workspace_id, role").eq("user_id", user.user.id).order("created_at", { ascending: false }).limit(1);
  if (error) throw error;
  if (m && m.length) {
    currentWorkspace = { id: m[0].workspace_id as string, role: m[0].role as string };
    return currentWorkspace.id;
  }
  const { data: ws, error: e2 } = await sb.from("workspaces").insert({ name: "My OfficeVerse", owner_id: user.user.id }).select("id").single();
  if (e2) throw e2;
  currentWorkspace = { id: ws.id as string, role: "owner" };
  return ws.id as string;
}

/** The office this browser is signed in to (set by ensureWorkspace). */
export let currentWorkspace: { id: string; role: string } | null = null;

const LAST_WS = "ov:last-workspace";
/** True when this browser last showed a different office; remembers this one. */
function switchedOffice(ws: string): boolean {
  try {
    const last = localStorage.getItem(LAST_WS);
    localStorage.setItem(LAST_WS, ws);
    return !!last && last !== ws;
  } catch {
    return false;
  }
}
/** Per-office things kept in this browser (last launch, packed ticks…). Display preferences stay. */
function clearOfficeCaches() {
  try {
    for (const k of ["ov:launch-last", "ov:packed-v1"]) localStorage.removeItem(k);
  } catch {}
}

export async function startSync(sb: SupabaseClient, workspaceId: string) {
  const store = useOffice;

  // ---- initial load
  const loaded: Partial<OfficeData> = {};
  for (const [coll, table] of Object.entries(COLLECTIONS) as [Coll, string][]) {
    const { data, error } = await sb.from(table).select("*").eq("workspace_id", workspaceId);
    if (error) {
      if (table === "approvals" || table === "chat_messages") {
        console.warn(`[sync] ${table}:`, error.message);
        continue;
      }
      throw new Error(`Couldn't load ${table}: ${error.message}`);
    }
    (loaded as Record<string, unknown>)[coll] = (data ?? []).map((r) => fromRow(r));
  }
  const { data: layout } = await sb.from("office_layouts").select("*").eq("workspace_id", workspaceId).maybeSingle();

  const fresh = !(loaded.companies && loaded.companies.length);
  // this browser may hold another account's office (e.g. you signed up a second account here)
  const otherOffice = switchedOffice(workspaceId);
  if (fresh) {
    // a brand-new account starts from the clean starter office, so the setup wizard runs.
    // Never upload whatever office this browser was showing before: it belongs to someone else.
    store.getState().resetAll();
    clearOfficeCaches();
    const s = store.getState();
    for (const [coll, table] of Object.entries(COLLECTIONS) as [Coll, string][]) {
      const rows = (s[coll] as unknown as Record<string, unknown>[]).map((r) => toRow(r, workspaceId));
      if (!rows.length) continue;
      const { error } = await sb.from(table).upsert(rows, { onConflict: "workspace_id,id" });
      // core tables must save; newer optional tables just warn (see migration 0002)
      if (error && !["approvals", "chat_messages"].includes(table)) throw new Error(`Couldn't save ${table}: ${error.message}`);
      if (error) console.warn(`[sync] ${table}:`, error.message);
    }
    const { error: layoutError } = await sb.from("office_layouts").upsert({ workspace_id: workspaceId, furniture: s.furniture, settings: s.settings });
    if (layoutError) throw new Error(`Couldn't save the office layout: ${layoutError.message}`);
  } else {
    if (otherOffice) {
      // don't carry the previous account's settings, stock or caches into this one
      store.getState().resetAll();
      clearOfficeCaches();
    }
    store.getState().hydrate({
      ...loaded,
      // cloud furniture saved for an older floor plan is replaced by the current default
      ...(layout
        ? (layout.settings?.layoutVersion ?? 1) < LAYOUT_VERSION
          ? { furniture: defaultFurniture({ ...store.getState().settings, ...layout.settings }), settings: { ...store.getState().settings, ...layout.settings, setupDone: layout.settings?.setupDone ?? true, layoutVersion: LAYOUT_VERSION } }
          : {
              // same floor plan: keep the saved positions, add any newly introduced default pieces
              furniture: [
                ...applyLayoutMoves(layout.furniture as OfficeData["furniture"]),
                ...missingDefaults(layout.furniture as OfficeData["furniture"], { ...store.getState().settings, ...layout.settings }),
              ],
              settings: { ...store.getState().settings, ...layout.settings, setupDone: layout.settings?.setupDone ?? true },
            }
        : {}),
    });
    // an office made before the setup wizard existed is already set up
    if (layout?.settings?.setupDone === undefined) store.getState().updateSettings({ setupDone: true });
  }

  // ---- outgoing changes (debounced diff, tracked per collection)
  // `synced` remembers what each table last saved successfully; a failed table
  // keeps its old snapshot and is retried on the next change.
  const synced: Record<string, unknown> = {};
  const snap = store.getState();
  for (const coll of Object.keys(COLLECTIONS)) synced[coll] = snap[coll as Coll];
  synced.layout = [snap.furniture, snap.settings];
  const warned = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const fail = (table: string, message: string) => {
    console.error(`[sync] ${table}:`, message);
    if (warned.has(table)) return;
    warned.add(table);
    const hint =
      table === "approvals" || table === "chat_messages"
        ? " Run the 0002 database update in Supabase (SQL Editor)."
        : " Changes are kept in this browser and will retry.";
    useUI.getState().toast("error", `Cloud save failed for ${table.replace("_", " ")}.${hint}`);
  };

  const flush = async () => {
    const cur = store.getState();
    for (const [coll, table] of Object.entries(COLLECTIONS) as [Coll, string][]) {
      const a = synced[coll] as { id: string }[];
      const b = cur[coll] as unknown as { id: string }[];
      if (a === b) continue;
      const before = new Map(a.map((x) => [x.id, x]));
      const changed = b.filter((x) => before.get(x.id) !== x);
      const ids = new Set(b.map((x) => x.id));
      const removed = a.filter((x) => !ids.has(x.id)).map((x) => x.id);
      let ok = true;
      if (changed.length) {
        const { error } = await sb.from(table).upsert(
          changed.map((r) => toRow(r as unknown as Record<string, unknown>, workspaceId)),
          { onConflict: "workspace_id,id" },
        );
        if (error) {
          ok = false;
          fail(table, error.message);
        }
      }
      if (ok && removed.length) {
        const { error } = await sb.from(table).delete().eq("workspace_id", workspaceId).in("id", removed);
        if (error) {
          ok = false;
          fail(table, error.message);
        }
      }
      if (ok) {
        synced[coll] = b;
        warned.delete(table);
      }
    }
    const [f, st] = synced.layout as [unknown, unknown];
    if (f !== cur.furniture || st !== cur.settings) {
      const { error } = await sb
        .from("office_layouts")
        .upsert({ workspace_id: workspaceId, furniture: cur.furniture, settings: cur.settings, updated_at: new Date().toISOString() });
      if (error) fail("office layout", error.message);
      else synced.layout = [cur.furniture, cur.settings];
    }
  };
  const unsub = store.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, 700);
  });

  // ---- realtime: notifications & tasks written by server jobs (Phase 2+)
  const channel = sb
    .channel(`ws-${workspaceId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `workspace_id=eq.${workspaceId}` }, (p) => mergeRemote("notifications", p))
    .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `workspace_id=eq.${workspaceId}` }, (p) => mergeRemote("tasks", p))
    .on("postgres_changes", { event: "*", schema: "public", table: "approvals", filter: `workspace_id=eq.${workspaceId}` }, (p) => mergeRemote("approvals", p))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `workspace_id=eq.${workspaceId}` }, (p) => mergeRemote("chatMessages", p))
    .subscribe();

  function mergeRemote(coll: "notifications" | "tasks" | "approvals" | "chatMessages", p: { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> }) {
    const s = store.getState();
    // decided in Telegram: run the normal decision flow (closes the task, logs it)
    if (coll === "approvals" && p.eventType === "UPDATE") {
      const local = s.approvals.find((a) => a.id === p.new.id);
      const status = p.new.status as string;
      if (local && local.status === "pending" && (status === "approved" || status === "rejected")) {
        s.decideApproval(local.id, status);
        useUI.getState().toast("info", `${local.id.startsWith("cancel-shopee-") ? "Settled" : status === "approved" ? "Approved" : "Rejected"} outside the app: ${local.summary}`);
        return;
      }
    }
    const list = s[coll] as unknown as { id: string }[];
    if (p.eventType === "DELETE") {
      const id = p.old.id as string;
      if (list.some((x) => x.id === id)) store.getState().hydrate({ [coll]: list.filter((x) => x.id !== id) } as Partial<OfficeData>);
      return;
    }
    const rec = fromRow<{ id: string }>(p.new);
    const existing = list.find((x) => x.id === rec.id);
    if (existing && JSON.stringify(existing) === JSON.stringify(rec)) return;
    // chat is oldest → newest; the other collections are newest first
    const next = existing ? list.map((x) => (x.id === rec.id ? rec : x)) : coll === "chatMessages" ? [...list, rec] : [rec, ...list];
    store.getState().hydrate({ [coll]: next } as Partial<OfficeData>);
    // remote change: mark as already synced so it isn't echoed back
    synced[coll] = store.getState()[coll];
  }

  return () => {
    unsub();
    if (timer) clearTimeout(timer);
    sb.removeChannel(channel);
  };
}
