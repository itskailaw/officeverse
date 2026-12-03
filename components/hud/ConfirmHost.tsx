"use client";

import { AlertTriangle, Info } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/lib/confirm";
import { cn } from "@/lib/utils";

/** Shows askConfirm / showNotice requests as a small glass card. */
export function ConfirmHost() {
  const req = useConfirm((s) => s.req);
  const close = (ok: boolean) => {
    const r = useConfirm.getState().req;
    useConfirm.getState().set(null);
    r?.resolve(ok);
  };
  return (
    <Dialog open={!!req} onOpenChange={(o) => !o && close(false)}>
      {req && (
        <DialogContent
          title={req.title}
          className="z-[80] max-w-md"
        >
          <div className="space-y-4 px-5 py-4">
            {req.message && (
              <p className="flex gap-2.5 text-sm leading-relaxed text-slate-700">
                {req.danger ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />}
                <span>{req.message}</span>
              </p>
            )}
            <div className="flex justify-end gap-2">
              {!req.notice && (
                <Button variant="ghost" onClick={() => close(false)}>
                  {req.cancelLabel ?? "Cancel"}
                </Button>
              )}
              <Button autoFocus onClick={() => close(true)} className={cn(req.danger && "bg-red-600 text-white hover:bg-red-700")}>
                {req.confirmLabel ?? "Confirm"}
              </Button>
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
