import { HttpError } from "@/lib/ai/server/guard";
import { answerVoice, workspaceForVoiceKey } from "@/lib/integrations/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const text = (body: string, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/**
 * Siri asks OfficeVerse. Apple Shortcuts: "Get contents of URL", POST, header
 * `Authorization: Bearer <voice key>`, JSON body { "q": <dictated text> }. The reply is plain text,
 * ready for "Speak text". Errors are also spoken-friendly sentences.
 */
export async function POST(req: Request) {
  try {
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "").trim();
    const ws = token ? await workspaceForVoiceKey(token) : null;
    if (!ws) return text("That voice key isn't valid any more. Make a new one in OfficeVerse settings, under Integrations.", 401);
    const raw = await req.text();
    let q = raw;
    try {
      const j = JSON.parse(raw) as { q?: unknown; question?: unknown; text?: unknown };
      q = String(j.q ?? j.question ?? j.text ?? "");
    } catch {}
    return text(await answerVoice(ws, q));
  } catch (e) {
    const msg = e instanceof HttpError && e.status === 429 ? "Lots of questions in a short time. Please wait a few minutes." : "Sorry, OfficeVerse couldn't answer just now. Please try again.";
    console.error("[voice]", e);
    return text(msg, 200);
  }
}
