"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, Share, X } from "lucide-react";

export interface LabelFile {
  url: string;
  blob: Blob;
  name: string;
  count: number;
}

/** True when OfficeVerse runs as an installed app (Home Screen / Dock), where there is no browser tab to open. */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const isIOS = () => typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1));

/**
 * The airway bills, shown inside the app with Print / Share and a Close button,
 * so the app is never replaced by the PDF with no way back.
 */
export function LabelsReady({ files, onClose }: { files: LabelFile[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const f = files[Math.min(i, files.length - 1)];
  const ios = isIOS();
  const asFile = f && new File([f.blob], f.name, { type: f.blob.type || "application/pdf" });
  const canShare = !!asFile && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [asFile] });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!f) return null;

  const print = async () => {
    // iPhone/iPad: the share sheet has Print (and Save to Files, AirDrop…); an in-page PDF can't be printed there
    if (ios && canShare && asFile) {
      await navigator.share({ files: [asFile], title: "Airway bills" }).catch(() => {});
      return;
    }
    try {
      frame.current?.contentWindow?.focus();
      frame.current?.contentWindow?.print();
    } catch {
      if (canShare && asFile) await navigator.share({ files: [asFile], title: "Airway bills" }).catch(() => {});
    }
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Airway bills" className="pointer-events-auto fixed inset-0 z-[90] flex flex-col bg-slate-900/95 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 text-white">
        <Printer className="h-5 w-5 shrink-0 text-sky-300" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">Airway bills ready</div>
          <div className="text-[11px] text-slate-300">
            {f.count} parcel{f.count === 1 ? "" : "s"}
            {files.length > 1 && ` · file ${i + 1} of ${files.length}`}
          </div>
        </div>
        {files.length > 1 && (
          <button onClick={() => setI((i + 1) % files.length)} className="h-10 rounded-xl px-3 text-sm font-medium text-slate-100 ring-1 ring-white/30 hover:bg-white/10">
            Next file
          </button>
        )}
        <button onClick={print} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sky-500 px-4 text-sm font-semibold text-white hover:bg-sky-400">
          {ios && canShare ? <Share className="h-4 w-4" /> : <Printer className="h-4 w-4" />} {ios && canShare ? "Print or share" : "Print"}
        </button>
        <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-xl text-slate-100 ring-1 ring-white/30 hover:bg-white/10">
          <X className="h-5 w-5" />
        </button>
      </div>
      <iframe ref={frame} key={f.url} src={f.url} title="Airway bills" className="min-h-0 w-full flex-1 bg-white" />
      {ios && canShare && <p className="px-3 py-2 text-center text-[11px] text-slate-300">Tap “Print or share”, then Print, to see every page.</p>}
    </div>,
    document.body,
  );
}
