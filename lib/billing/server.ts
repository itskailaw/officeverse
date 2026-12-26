import "server-only";
import { createHmac } from "node:crypto";
import { HttpError } from "@/lib/ai/server/guard";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { getWsState, setWsState } from "@/lib/integrations/ws-state";
import { isOperatorWorkspace } from "@/lib/admin";
import { access, monthKey, overLimit, stripeSigOk, type Access, type BillingRecord, type Meter, type PlanId } from "./plans";

/**
 * Billing is on once Stripe is set up in Vercel: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and the monthly
 * prices STRIPE_PRICE_STARTER / STRIPE_PRICE_PRO. Until then nothing is locked or counted.
 */
export const billingEnabled = () => !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_STARTER);

export const priceFor = (plan: PlanId) => (plan === "starter" ? process.env.STRIPE_PRICE_STARTER : plan === "pro" ? process.env.STRIPE_PRICE_PRO : undefined);
const planForPrice = (price: string | undefined): PlanId | undefined => (price && price === process.env.STRIPE_PRICE_PRO ? "pro" : price && price === process.env.STRIPE_PRICE_STARTER ? "starter" : undefined);

export const getBilling = (ws: string) => getWsState<BillingRecord | null>(ws, "billing", null);
export const usageKey = (now = Date.now()) => `usage:${monthKey(now)}`;
export const getUsage = (ws: string) => getWsState<Partial<Record<Meter, number>>>(ws, usageKey(), {});

async function wsCreated(ws: string): Promise<string> {
  const { data } = await getAdminSupabase().from("workspaces").select("created_at").eq("id", ws).maybeSingle();
  return (data?.created_at as string) ?? new Date().toISOString();
}

export async function accessFor(ws: string): Promise<Access & { exempt: boolean }> {
  const exempt = !billingEnabled() || (await isOperatorWorkspace(ws));
  const [b, created] = await Promise.all([getBilling(ws), wsCreated(ws)]);
  const a = access(exempt ? { comp: true } : b, created);
  return { ...a, exempt };
}

/** Count one use of a paid feature, or refuse with 402 when the plan doesn't allow it. Never blocks before billing is on. */
export async function meter(ws: string, kind: Meter) {
  const used = await getUsage(ws);
  if (billingEnabled()) {
    const a = await accessFor(ws);
    const why = a.exempt ? null : overLimit(a, used, kind);
    if (why) throw new HttpError(402, why);
  }
  // always counted, so the admin page shows real use even before billing is on
  await setWsState(ws, usageKey(), { ...used, [kind]: (used[kind] ?? 0) + 1 }).catch(() => false);
}

/** Meter for routes that only know the signed-in user: finds their workspace; skips when there are no accounts. */
export async function meterUser(kind: Meter) {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SECRET_KEY) return;
  const { getMembership } = await import("@/lib/integrations/store");
  const m = await getMembership().catch(() => null);
  if (m) await meter(m.workspaceId, kind);
}

// ---- Stripe REST (no SDK): form-encoded requests ----

function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v as Record<string, unknown>, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe<T>(path: string, params?: Record<string, unknown>, method: "GET" | "POST" = params ? "POST" : "GET"): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new HttpError(503, "Billing isn't set up yet.");
  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: method === "POST" && params ? form(params) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  if (!res.ok) {
    console.error("[stripe]", path, res.status, j.error?.message);
    throw new HttpError(502, "The payment page couldn't be opened. Please try again.");
  }
  return j as T;
}

let priceCache: { at: number; v: Record<string, { amount: number; currency: string; interval: string }> } | null = null;
/** Monthly prices to show on the plan cards, read from Stripe (cached 1 hour). */
export async function planPrices(): Promise<Partial<Record<PlanId, { amount: number; currency: string; interval: string }>>> {
  if (!billingEnabled()) return {};
  if (!priceCache || Date.now() - priceCache.at > 3600_000) {
    const v: Record<string, { amount: number; currency: string; interval: string }> = {};
    for (const plan of ["starter", "pro"] as const) {
      const id = priceFor(plan);
      if (!id) continue;
      const p = await stripe<{ unit_amount?: number; currency?: string; recurring?: { interval?: string } }>(`/prices/${encodeURIComponent(id)}`).catch(() => null);
      if (p?.unit_amount != null) v[plan] = { amount: p.unit_amount / 100, currency: (p.currency ?? "myr").toUpperCase(), interval: p.recurring?.interval ?? "month" };
    }
    priceCache = { at: Date.now(), v };
  }
  return priceCache.v;
}

export async function checkoutUrl(ws: string, plan: PlanId, origin: string): Promise<string> {
  const price = priceFor(plan);
  if (!price) throw new HttpError(400, "That plan isn't available.");
  const b = await getBilling(ws);
  const s = await stripe<{ url: string }>("/checkout/sessions", {
    mode: "subscription",
    line_items: { 0: { price, quantity: 1 } },
    success_url: `${origin}/office?billing=done`,
    cancel_url: `${origin}/office?billing=cancel`,
    client_reference_id: ws,
    ...(b?.customerId ? { customer: b.customerId } : {}),
    subscription_data: { metadata: { workspace_id: ws } },
    metadata: { workspace_id: ws },
    allow_promotion_codes: "true",
  });
  return s.url;
}

export async function portalUrl(ws: string, origin: string): Promise<string> {
  const b = await getBilling(ws);
  if (!b?.customerId) throw new HttpError(400, "No plan to manage yet.");
  const s = await stripe<{ url: string }>("/billing_portal/sessions", { customer: b.customerId, return_url: `${origin}/office` });
  return s.url;
}

type Sub = { id: string; customer: string; status: string; cancel_at_period_end?: boolean; current_period_end?: number; items?: { data?: { price?: { id?: string }; current_period_end?: number }[] }; metadata?: { workspace_id?: string } };

async function saveSub(ws: string, sub: Sub) {
  const prev = (await getBilling(ws)) ?? {};
  const end = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  await setWsState(ws, "billing", {
    ...prev,
    plan: planForPrice(sub.items?.data?.[0]?.price?.id) ?? prev.plan,
    status: sub.status,
    periodEnd: end ? new Date(end * 1000).toISOString() : null,
    customerId: sub.customer,
    subscriptionId: sub.id,
    cancelAtPeriodEnd: !!sub.cancel_at_period_end,
    updatedAt: new Date().toISOString(),
  } satisfies BillingRecord);
}

/** Stripe webhook: verify, then keep the workspace's plan in step. */
export async function handleWebhook(raw: string, sig: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !stripeSigOk(sig, raw, (d) => createHmac("sha256", secret).update(d).digest("hex"))) throw new HttpError(400, "Bad signature.");
  const ev = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };
  const o = ev.data.object;
  if (ev.type === "checkout.session.completed") {
    const ws = (o.client_reference_id as string) || (o.metadata as { workspace_id?: string })?.workspace_id;
    if (ws && o.subscription) await saveSub(ws, await stripe<Sub>(`/subscriptions/${o.subscription as string}`));
  } else if (ev.type.startsWith("customer.subscription.")) {
    const sub = o as unknown as Sub;
    const ws = sub.metadata?.workspace_id;
    if (ws) await saveSub(ws, sub);
  }
}

/** An admin gives (or takes back) free use. */
export async function setComp(ws: string, comp: boolean) {
  const prev = (await getBilling(ws)) ?? {};
  await setWsState(ws, "billing", { ...prev, comp, updatedAt: new Date().toISOString() });
}
