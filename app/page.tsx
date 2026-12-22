import { redirect } from "next/navigation";

/** The site root opens the office; a confirmation-email link that lands here goes to the confirm page. */
export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  if (q.code || q.token_hash || q.error || q.error_code) {
    const qs = new URLSearchParams(Object.entries(q).flatMap(([k, v]) => (v == null ? [] : (Array.isArray(v) ? v : [v]).map((x) => [k, x] as [string, string]))));
    redirect(`/auth/confirm?${qs}`);
  }
  redirect("/office");
}
