// Plans, trial and monthly limits: pure (unit-tested; server and browser).

export type PlanId = "trial" | "starter" | "pro";
export type Meter = "ai" | "launch";

export interface Plan {
  id: PlanId;
  name: string;
  /** per calendar month (Malaysia time) */
  limits: Record<Meter, number>;
  blurb: string;
}

export const TRIAL_DAYS = 14;

export const PLANS: Record<PlanId, Plan> = {
  trial: { id: "trial", name: "Free trial", limits: { ai: 150, launch: 3 }, blurb: `${TRIAL_DAYS} days, no card` },
  starter: { id: "starter", name: "Starter", limits: { ai: 600, launch: 10 }, blurb: "One shop, the full office" },
  pro: { id: "pro", name: "Pro", limits: { ai: 3000, launch: 40 }, blurb: "Busy shops and teams" },
};

export const METER_LABEL: Record<Meter, string> = { ai: "AI tasks & chats", launch: "Product launches" };

/** What the webhook stores for a workspace (workspace_state "billing"). */
export interface BillingRecord {
  plan?: PlanId;
  /** Stripe subscription status: active, trialing, past_due, canceled, unpaid, incomplete… */
  status?: string;
  periodEnd?: string | null;
  customerId?: string;
  subscriptionId?: string;
  cancelAtPeriodEnd?: boolean;
  /** an admin gave this workspace free use */
  comp?: boolean;
  updatedAt?: string;
}

export interface Access {
  plan: Plan;
  /** may use paid features */
  active: boolean;
  state: "comp" | "paid" | "trial" | "grace" | "ended" | "unpaid";
  trialEnds: string | null;
  daysLeft: number | null;
  message: string | null;
}

const DAY = 86400_000;

/** Where a workspace stands: paying, in trial, a few days' grace after a failed payment, or locked. */
export function access(b: BillingRecord | null, workspaceCreated: string | Date, now = Date.now()): Access {
  if (b?.comp) return { plan: PLANS.pro, active: true, state: "comp", trialEnds: null, daysLeft: null, message: null };
  const st = b?.status;
  if (b?.plan && b.plan !== "trial" && (st === "active" || st === "trialing")) return { plan: PLANS[b.plan], active: true, state: "paid", trialEnds: null, daysLeft: null, message: b.cancelAtPeriodEnd && b.periodEnd ? `Ends ${b.periodEnd.slice(0, 10)}` : null };
  if (b?.plan && b.plan !== "trial" && st === "past_due") return { plan: PLANS[b.plan], active: true, state: "grace", trialEnds: null, daysLeft: null, message: "Payment failed. Update your card to keep the office running." };
  const ends = new Date(new Date(workspaceCreated).getTime() + TRIAL_DAYS * DAY);
  const left = Math.ceil((ends.getTime() - now) / DAY);
  if (!b?.subscriptionId && left > 0) return { plan: PLANS.trial, active: true, state: "trial", trialEnds: ends.toISOString(), daysLeft: left, message: left <= 3 ? `Trial ends in ${left} day${left > 1 ? "s" : ""}` : null };
  if (b?.subscriptionId) return { plan: PLANS.trial, active: false, state: "unpaid", trialEnds: ends.toISOString(), daysLeft: 0, message: "Your plan has ended. Choose a plan to keep using the office." };
  return { plan: PLANS.trial, active: false, state: "ended", trialEnds: ends.toISOString(), daysLeft: 0, message: "Your free trial has ended. Choose a plan to keep using the office." };
}

/** Month bucket in Malaysia time, e.g. "2026-12". */
export function monthKey(now = Date.now()) {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 7);
}

/** Can one more be used? null = yes, otherwise the reason. */
export function overLimit(a: Access, used: Partial<Record<Meter, number>>, meter: Meter): string | null {
  if (!a.active) return a.message ?? "Choose a plan to keep using the office.";
  if (a.state === "comp") return null;
  const lim = a.plan.limits[meter];
  if ((used[meter] ?? 0) >= lim) return `You've used all ${lim} ${METER_LABEL[meter].toLowerCase()} in your ${a.plan.name} plan this month.${a.plan.id === "pro" ? " They reset on the 1st." : " Upgrade for more, or wait until the 1st."}`;
  return null;
}

/** Stripe-Signature check (pure, given an HMAC function): "t=…,v1=…" over `${t}.${body}`, within 5 minutes. */
export function stripeSigOk(header: string | null, body: string, hmacHex: (data: string) => string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]).filter((p) => p.length === 2 && p[0] !== "v1"));
  const v1 = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > 300 || !v1.length) return false;
  const want = hmacHex(`${t}.${body}`);
  return v1.some((s) => s.length === want.length && timingSafe(s, want));
}
function timingSafe(a: string, b: string) {
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
