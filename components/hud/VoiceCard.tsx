"use client";

// Settings → Integrations → Voice: switch on "Hey Office", and set up Siri (Apple Shortcuts) with a
// private voice key. The key is shown once; OfficeVerse only keeps a fingerprint of it.

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Mic, Trash2 } from "lucide-react";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { askConfirm } from "@/lib/confirm";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/utils";
import { wakeWordSupported } from "./WakeWord";

interface KeyInfo {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
}

function CopyRow({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-1.5">
      <div className="text-[11px] font-semibold text-slate-600">{label}</div>
      <div className="mt-0.5 flex items-center gap-2">
        <code className={`min-w-0 flex-1 truncate rounded-md px-2 py-1.5 font-mono text-[11px] ${secret ? "bg-amber-50 text-amber-900 ring-1 ring-amber-200" : "bg-slate-100 text-slate-700"}`}>{value}</code>
        <button
          type="button"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100"
          onClick={() =>
            void navigator.clipboard?.writeText(value).then(() => {
              setDone(true);
              setTimeout(() => setDone(false), 1500);
            })
          }
          aria-label={`Copy ${label}`}
        >
          {done ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}

export function VoiceCard({ owner }: { owner: boolean }) {
  const wake = useOffice((s) => !!s.settings.wakeWord);
  const toast = useUI((s) => s.toast);
  const [keys, setKeys] = useState<KeyInfo[] | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [supported, setSupported] = useState(true);
  useEffect(() => setSupported(wakeWordSupported()), []);
  const url = typeof window !== "undefined" ? `${window.location.origin}/api/voice/ask` : "/api/voice/ask";

  const load = useCallback(async () => {
    if (!owner) return;
    const r = await fetch("/api/voice/keys", { cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as { keys?: KeyInfo[] };
    setKeys(j.keys ?? []);
  }, [owner]);
  useEffect(() => void load(), [load]);

  const create = async () => {
    setBusy(true);
    try {
      const r = await fetch("/api/voice/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label: `Siri · ${new Date().toLocaleDateString("en-MY")}` }) });
      const j = (await r.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!r.ok || !j.token) throw new Error(j.error ?? `Request failed (${r.status})`);
      setFresh(j.token);
      void load();
    } catch (e) {
      toast("error", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const revoke = async (k: KeyInfo) => {
    if (!(await askConfirm({ title: "Switch this voice key off?", message: "Siri shortcuts using it will stop working straight away.", confirmLabel: "Switch off", danger: true }))) return;
    await fetch(`/api/voice/keys?id=${k.id}`, { method: "DELETE" });
    void load();
  };

  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center gap-2">
        <Mic className="h-4 w-4 text-sky-600" />
        <div className="text-sm font-semibold text-slate-800">Voice: “Hey Office” &amp; Siri</div>
      </div>

      {/* Hey Office */}
      <div className="mt-3 rounded-lg bg-slate-50 p-3">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-sky-600"
            checked={wake}
            disabled={!supported}
            onChange={(e) => useOffice.getState().updateSettings({ wakeWord: e.target.checked })}
          />
          <span className="text-xs text-slate-700">
            <b>“Hey Office”</b> — while OfficeVerse is open, say <i>“Hey Office, open the dashboard”</i>, <i>“Hey Office, how much did we sell today?”</i>, <i>“Hey Office, call Farid”</i>
            or <i>“Hey Office, ask Mia for a Raya idea”</i>.
            <span className="mt-1 block text-[11px] text-slate-500">
              {supported
                ? "Works in Chrome and Edge, and in Safari on iPad. The office must be open on screen (browsers don't listen in the background). Your browser turns speech into text; nothing is recorded."
                : "This browser can't listen for a wake word — use Chrome or Edge on a computer, or Safari on iPad."}
            </span>
          </span>
        </label>
      </div>

      {/* Siri */}
      <div className="mt-3">
        <div className="text-xs font-semibold text-slate-800">Siri (iPhone, iPad, Mac, Watch, HomePod, CarPlay)</div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Say <i>“Hey Siri, OfficeVerse”</i>, ask your question, and Siri reads the answer — even with the app closed. Questions about sales, parcels, urgent orders, ads
          balance and approvals are answered instantly; anything else goes to the right staff member (and shows in their chat).
        </p>
        {!owner ? (
          <p className="mt-2 text-[11px] text-slate-500">Only the workspace owner can set up Siri.</p>
        ) : (
          <>
            {fresh && (
              <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                <div className="text-[11px] font-semibold text-amber-900">Your new voice key — copy it now, it won&apos;t be shown again</div>
                <CopyRow label="Voice key" value={fresh} secret />
                <p className="mt-1 text-[11px] text-amber-900">Keep it private: anyone with this key can ask your office questions. Switch it off below if a phone is lost.</p>
              </div>
            )}
            <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[11px] text-slate-700">
              <li>
                {fresh ? "Key made ✓" : "Make a voice key:"}{" "}
                {!fresh && (
                  <Button size="sm" variant="outline" className="ml-1 h-6 px-2 text-[11px]" onClick={() => void create()} disabled={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Make voice key
                  </Button>
                )}
              </li>
              <li>
                On your iPhone, open <b>Shortcuts</b> → <b>+</b> and name it <b>OfficeVerse</b> (the name is what you say to Siri).
              </li>
              <li>
                Add <b>Dictate Text</b> (language: English, stop listening: After Pause).
              </li>
              <li>
                Add <b>Get Contents of URL</b>: paste the address below, tap <b>Show More</b>, Method <b>POST</b>, add a Header named <b>Authorization</b> with value{" "}
                <b>Bearer</b>, a space, then your voice key. Request Body <b>JSON</b>: add a Text field named <b>q</b> and choose <b>Dictated Text</b>.
                <CopyRow label="Address" value={url} />
              </li>
              <li>
                Add <b>Speak Text</b> (it uses the result automatically). Done — say <i>“Hey Siri, OfficeVerse”</i>.
              </li>
            </ol>
            <p className="mt-2 text-[11px] text-slate-500">Tip: on the Mac, the same shortcut syncs over iCloud; on Apple Watch and HomePod it runs through your iPhone.</p>

            {keys && keys.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-600">Voice keys</div>
                {keys.map((k) => (
                  <div key={k.id} className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600">
                    <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-medium text-slate-700">{k.label}</span>
                    <span>· {k.lastUsedAt ? `used ${timeAgo(k.lastUsedAt)}` : "not used yet"}</span>
                    <button type="button" className="ml-auto flex items-center gap-1 text-red-600 hover:underline" onClick={() => void revoke(k)}>
                      <Trash2 className="h-3 w-3" /> Switch off
                    </button>
                  </div>
                ))}
                {fresh === null && keys.length < 5 && (
                  <button type="button" className="text-[11px] font-semibold text-sky-700 hover:underline" onClick={() => void create()} disabled={busy}>
                    + Make another key (e.g. for another phone)
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
