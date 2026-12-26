/** Pure rules for the System health page (unit-tested). */
export type Level = "ok" | "warn" | "bad" | "off";
export interface Check {
  key: string;
  area: "Marketplaces" | "Automation" | "Messaging" | "Setup";
  label: string;
  level: Level;
  detail: string;
  fix?: string;
  /** on OfficeVerse's side (server keys, scheduler, app settings): customers can't fix it, the admins can */
  platform?: boolean;
}

/** Keys of checks that are about OfficeVerse itself rather than the customer's own shop or settings. */
export const PLATFORM_KEYS = ["ai", "cron", "scheduler", "shopee-push", "lazada-push"];

/** What a customer sees for a problem on OfficeVerse's side: no keys, no Vercel, no cron. */
export function forCustomer(checks: Check[]): Check[] {
  return checks.map((c) => {
    if (!c.platform && !PLATFORM_KEYS.includes(c.key)) return c;
    if (c.level === "ok" || c.level === "off") return { ...c, platform: true, fix: undefined };
    return { ...c, platform: true, detail: c.level === "bad" ? "A problem on OfficeVerse's side. Our team has been told and is fixing it." : "Running a little behind. Our team is keeping an eye on it.", fix: undefined };
  });
}

const mins = (iso: string | null | undefined, now: number) => (iso ? (now - Date.parse(iso)) / 60000 : Infinity);
export const ago = (m: number) => (!Number.isFinite(m) ? "never" : m < 1 ? "just now" : m < 60 ? `${Math.round(m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`);

export interface StoreFacts {
  platform: "shopee" | "lazada";
  status: string;
  lastSync: string | null;
  lastError: string | null;
  refreshExpires: string | null;
  lastPush: string | null;
  autoRun: { at: string; source: string; state: string } | null;
  lastScheduledRun: string | null;
}

export function storeChecks(f: StoreFacts, now = Date.now()): Check[] {
  const name = f.platform === "shopee" ? "Shopee" : "Lazada";
  const out: Check[] = [];
  const syncM = mins(f.lastSync, now);
  const expDays = f.refreshExpires ? (Date.parse(f.refreshExpires) - now) / 86400000 : Infinity;
  if (f.status === "expired")
    out.push({ key: `${f.platform}-conn`, area: "Marketplaces", label: `${name} connection`, level: "bad", detail: "Login expired — no orders are syncing.", fix: `Settings → Integrations → ${name} → Re-connect` });
  else if (f.status === "error")
    out.push({ key: `${f.platform}-conn`, area: "Marketplaces", label: `${name} connection`, level: "bad", detail: `Last sync failed: ${(f.lastError ?? "unknown error").slice(0, 140)}`, fix: `Settings → Integrations → ${name} → Sync now; if it keeps failing, Re-connect` });
  else if (expDays < 5)
    out.push({ key: `${f.platform}-conn`, area: "Marketplaces", label: `${name} connection`, level: "warn", detail: `Login expires in ${Math.max(0, Math.round(expDays))} day(s).`, fix: `Settings → Integrations → ${name} → Re-connect` });
  else out.push({ key: `${f.platform}-conn`, area: "Marketplaces", label: `${name} connection`, level: "ok", detail: "Connected." });

  out.push({
    key: `${f.platform}-sync`,
    area: "Marketplaces",
    label: `${name} order sync`,
    level: syncM > 360 ? "bad" : syncM > 60 ? "warn" : "ok",
    detail: `Last synced ${ago(syncM)}.`,
    fix: syncM > 60 ? `Settings → Integrations → ${name} → Sync now` : undefined,
  });
  const pushM = mins(f.lastPush, now);
  out.push({
    key: `${f.platform}-push`,
    area: "Marketplaces",
    label: `${name} instant updates`,
    level: !f.lastPush ? "warn" : pushM > 2 * 1440 ? "warn" : "ok",
    detail: f.lastPush ? `Last instant update ${ago(pushM)}.` : "No instant update received yet — new orders rely on the 10-minute check.",
    fix: !f.lastPush || pushM > 2 * 1440 ? (f.platform === "shopee" ? "Shopee Open Platform → Push Mechanism: Live Call Back URL + Order Status Push" : "Lazada Open Platform → App → Push: callback URL + order push") : undefined,
  });
  return out;
}

export function schedulerCheck(lastScheduled: string | null, now = Date.now()): Check {
  const m = mins(lastScheduled, now);
  return {
    key: "scheduler",
    area: "Automation",
    label: "10-minute order check",
    level: m > 60 ? "bad" : m > 25 ? "warn" : "ok",
    detail: lastScheduled ? `Last ran ${ago(m)}.` : "Hasn't run yet.",
    fix: m > 25 ? "cron-job.org: check the \"orders\" job is enabled and its Authorization header matches CRON_SECRET in Vercel" : undefined,
  };
}

/** Worth a message: anything broken, and a shop login that is about to expire (a warning with time to act). */
export const alertable = (c: Check) => c.level === "bad" || (c.level === "warn" && c.key.endsWith("-conn"));

/** Which checks need a message now (newly broken, or newly about to break), and which recovered — compared with the last state. */
export function transitions(prev: Record<string, Level>, checks: Check[]) {
  const was = (c: Check) => prev[c.key];
  const wasAlerted = (c: Check) => was(c) === "bad" || (was(c) === "warn" && c.key.endsWith("-conn"));
  // a new alert when it becomes alertable, or gets worse (warn → bad); never again for the same state
  const broke = checks.filter((c) => alertable(c) && was(c) !== c.level && !(was(c) === "bad" && c.level === "warn"));
  const fixed = checks.filter((c) => !alertable(c) && wasAlerted(c));
  const next: Record<string, Level> = Object.fromEntries(checks.map((c) => [c.key, c.level]));
  return { broke, fixed, next };
}

/** One line for the morning briefing: all fine, or what needs attention. */
export function healthLine(checks: Check[]): string {
  const bad = checks.filter((c) => c.level === "bad");
  const warn = checks.filter((c) => c.level === "warn");
  if (!bad.length && !warn.length) return "🟢 Systems: all working.";
  const name = (c: Check) => c.label;
  return [bad.length ? `🔴 Not working: ${bad.map(name).join(", ")}.` : "", warn.length ? `🟡 Check soon: ${warn.map(name).join(", ")}.` : ""].filter(Boolean).join(" ");
}
