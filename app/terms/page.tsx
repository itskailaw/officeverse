import Link from "next/link";

export const metadata = { title: "Terms — OfficeVerse" };

// A plain starting point. Have it checked before taking payments.
export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-sm leading-relaxed text-slate-700">
      <Link href="/" className="text-sky-700 underline">
        ← OfficeVerse
      </Link>
      <h1 className="mb-4 mt-6 text-2xl font-bold text-slate-900">Terms of use</h1>
      <p>By creating an account you agree to these terms.</p>
      <h2 className="mt-6 font-semibold text-slate-900">The service</h2>
      <p>OfficeVerse helps you run a Shopee and Lazada shop: it reads your orders and sales, prints airway bills, and drafts listings, replies and prices with AI. You stay responsible for what you publish, send and sell. Check AI-written text, prices and listings before you use them.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Your shop accounts</h2>
      <p>You connect your shops through Shopee&apos;s and Lazada&apos;s own login pages and can disconnect at any time in Settings → Integrations. Follow each marketplace&apos;s own rules.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Plans and payment</h2>
      <p>New accounts get a free trial. After it, a paid plan is needed to keep using the office. Plans renew monthly by card through Stripe until you cancel; cancelling stops the next renewal. Each plan has monthly limits on AI use and product launches, shown in Settings → Data → Plan &amp; billing.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Fair use</h2>
      <p>Don&apos;t use OfficeVerse for anything unlawful, to mislead buyers, or to overload the service. We may suspend accounts that do.</p>
      <h2 className="mt-6 font-semibold text-slate-900">No guarantee</h2>
      <p>We work to keep OfficeVerse running and accurate, but it is provided as is. Marketplace data can be late or incomplete, and we aren&apos;t liable for lost sales or penalties. Our liability is limited to what you paid in the last three months.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Changes</h2>
      <p>We may update these terms and will tell you in the app when we do.</p>
    </main>
  );
}
