import Link from "next/link";

export const metadata = { title: "Privacy — OfficeVerse" };

// A plain starting point, written with Malaysia's PDPA in mind. Have it checked before taking payments.
export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12 text-sm leading-relaxed text-slate-700">
      <Link href="/" className="text-sky-700 underline">
        ← OfficeVerse
      </Link>
      <h1 className="mb-4 mt-6 text-2xl font-bold text-slate-900">Privacy</h1>
      <h2 className="mt-6 font-semibold text-slate-900">What we keep</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Your sign-in email and your office settings (company name, logo, staff, layout).</li>
        <li>Orders, sales, products, returns and reviews read from the shops you connect, including buyer names and addresses needed for shipping.</li>
        <li>Shop login tokens, stored encrypted. We never see your Shopee or Lazada password.</li>
        <li>What you ask your AI staff, and what they answer.</li>
      </ul>
      <h2 className="mt-6 font-semibold text-slate-900">Why</h2>
      <p>Only to run your office: show your numbers, print airway bills, send your alerts, and do the tasks you give. We don&apos;t sell your data or use it for advertising.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Who else handles it</h2>
      <p>Supabase (database and sign-in), Vercel (hosting), Anthropic (AI), Stripe (payments), Resend (email), Telegram (alerts, if you link it), and Shopee and Lazada themselves.</p>
      <h2 className="mt-6 font-semibold text-slate-900">Your choices</h2>
      <p>Download all your data any time in Settings → Data → Download my data. Disconnect a shop in Settings → Integrations. To delete your account and data, contact us from your sign-in email.</p>
    </main>
  );
}
