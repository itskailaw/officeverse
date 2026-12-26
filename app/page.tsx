import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getServerSupabase } from "@/lib/supabase/server";
import { planPrices } from "@/lib/billing/server";
import { PLANS, TRIAL_DAYS } from "@/lib/billing/plans";

export const metadata: Metadata = {
  title: "OfficeVerse — a virtual office that runs your Shopee & Lazada shop",
  description: "Orders, airway bills, sales, profit and new product listings, handled by an AI team in a 3D office.",
};

/** Signed in → the office. Otherwise the landing page. A confirmation-email link that lands here goes to the confirm page. */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  if (q.code || q.token_hash || q.error || q.error_code) {
    const qs = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (v == null ? [] : (Array.isArray(v) ? v : [v]).map((x) => [k, x] as [string, string]))));
    redirect(`/auth/confirm?${qs}`);
  }
  const sb = await getServerSupabase();
  if (!sb) redirect("/office");
  const { data } = await sb.auth.getUser();
  if (data.user) redirect("/office");
  const prices = await planPrices().catch(() => ({}) as Awaited<ReturnType<typeof planPrices>>);
  return <Landing prices={prices} />;
}

const FEATURES: [string, string, string][] = [
  ["📦", "Orders & airway bills", "New Shopee and Lazada orders come in every 10 minutes. Print every airway bill in one tap, tick what's packed, arrange drop-off."],
  ["🚀", "New product launch", "Drop a product photo. Your team writes the title, description and keywords in English and Malay, designs posters, makes a short video and suggests a price."],
  ["📈", "Sales & profit", "Today's sales, best sellers, ad spend and real profit after marketplace fees, in one dashboard."],
  ["💬", "Telegram & morning briefing", "Order alerts and an 8:30am briefing on your phone. Ask your staff anything in chat."],
  ["⭐", "Reviews, campaigns & prices", "Draft replies to reviews, plan sale events, and set prices for the margin you want."],
  ["🏢", "Your own 3D office", "Your company name and logo, the departments you need, staff you can talk to. Works as an app on your phone too."],
];

function Landing({ prices }: { prices: Awaited<ReturnType<typeof planPrices>> }) {
  const money = (p?: { amount: number; currency: string }) => (p ? `${p.currency === "MYR" ? "RM" : `${p.currency} `}${p.amount % 1 ? p.amount.toFixed(2) : p.amount}` : null);
  const shown = (["starter", "pro"] as const).filter((id) => prices[id]);
  return (
    <main className="min-h-dvh bg-white text-slate-900">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/officeverse-logo-200.png" alt="" className="h-9 w-9 rounded-lg" />
        <span className="text-lg font-bold">OfficeVerse</span>
        <Link href="/login" className="ml-auto text-sm font-medium text-slate-600 hover:text-slate-900">
          Sign in
        </Link>
        <Link href="/login?signup=1" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
          Start free
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 pb-16 pt-8 lg:grid-cols-2">
        <div>
          <p className="mb-3 inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">For Shopee & Lazada sellers in Malaysia</p>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">A virtual office that runs your online shop.</h1>
          <p className="mt-4 text-lg text-slate-600">Orders, airway bills, sales, profit and new listings, handled by an AI team in your own 3D office.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/login?signup=1" className="rounded-xl bg-slate-900 px-6 py-3 font-semibold text-white">
              {shown.length ? `Start ${TRIAL_DAYS}-day free trial` : "Start free"}
            </Link>
            <a href="#how" className="rounded-xl border border-slate-200 px-6 py-3 font-semibold text-slate-700">
              See how it works
            </a>
          </div>
          <p className="mt-3 text-xs text-slate-500">No card needed. Set up in 5 minutes.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/landing/office.jpg" alt="The 3D office with departments and staff" className="w-full rounded-2xl border border-slate-200 shadow-xl" />
      </section>

      <section id="how" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-3xl font-bold">Everything a small shop needs</h2>
          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([icon, t, d]) => (
              <div key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-2xl">{icon}</div>
                <div className="mt-2 font-semibold">{t}</div>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/launch.jpg" alt="A product listing written by the team" className="w-full rounded-2xl border border-slate-200 shadow-lg" />
          <div>
            <h2 className="text-3xl font-bold">New product? Hand it to the team.</h2>
            <ol className="mt-5 space-y-3 text-slate-700">
              <li>
                <b>1.</b> Drop one product photo and the cost price.
              </li>
              <li>
                <b>2.</b> In about a minute: listing in English and Malay, posters, a short video and a suggested price.
              </li>
              <li>
                <b>3.</b> Copy it in, or send it to Shopee as a draft to check and publish.
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-16">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-5 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Know your numbers every morning.</h2>
            <p className="mt-4 text-slate-600">Sales by platform, what to pack, low stock, ad credit and profit after fees. The same on your phone, with a briefing on Telegram at 8:30am.</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/landing/dashboard.jpg" alt="The sales dashboard" className="w-full rounded-2xl border border-slate-200 shadow-lg" />
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-4xl px-5 py-16 text-center">
        <h2 className="text-3xl font-bold">Simple pricing</h2>
        <p className="mt-2 text-slate-600">{shown.length ? `${TRIAL_DAYS} days free, then pick a plan. Cancel any time.` : "Free during early access."}</p>
        {shown.length ? (
          <div className="mt-8 grid grid-cols-1 gap-4 text-left sm:grid-cols-2">
            {shown.map((id) => {
              const p = PLANS[id];
              return (
                <div key={id} className={id === "pro" ? "rounded-2xl border-2 border-sky-400 p-6" : "rounded-2xl border border-slate-200 p-6"}>
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-slate-500">{p.blurb}</div>
                  <div className="my-3 text-3xl font-extrabold">
                    {money(prices[id])}
                    <span className="text-sm font-normal text-slate-500"> / month</span>
                  </div>
                  <ul className="space-y-1.5 text-sm text-slate-700">
                    <li>✓ Orders, airway bills, sales & profit</li>
                    <li>✓ {p.limits.ai.toLocaleString()} AI tasks & chats a month</li>
                    <li>✓ {p.limits.launch} product launches a month</li>
                    <li>✓ Telegram alerts & morning briefing</li>
                  </ul>
                </div>
              );
            })}
          </div>
        ) : null}
        <Link href="/login?signup=1" className="mt-8 inline-block rounded-xl bg-slate-900 px-8 py-3 font-semibold text-white">
          Start free
        </Link>
      </section>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} OfficeVerse ·{" "}
        <Link href="/terms" className="underline">
          Terms
        </Link>{" "}
        ·{" "}
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
