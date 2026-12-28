"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Quick refresh: new orders and drop-off scans (a few seconds). */
export function QuickRefresh({ disabled, icon }: { disabled?: boolean; icon?: boolean }) {
  const toast = useUI((s) => s.toast);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const before = useLive.getState().summary;
    try {
      const r = await fetch("/api/fulfil/orders", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { errors?: string[]; finished?: boolean; error?: string };
      if (!r.ok) throw new Error(j.error ?? `Refresh failed (${r.status})`);
      await useLive.getState().loadSummary(true);
      const after = useLive.getState().summary;
      if (j.errors?.length) toast("error", `Couldn't reach ${j.errors.join("; ")}`);
      else if (after && before) {
        const newOrders = after.today.orders - before.today.orders;
        const shipped = before.toPack.processed - after.toPack.processed;
        const bits = [newOrders > 0 ? `🛒 ${newOrders} new order${newOrders > 1 ? "s" : ""}` : "", shipped > 0 ? `✅ ${shipped} parcel${shipped > 1 ? "s" : ""} scanned at drop-off` : ""].filter(Boolean);
        toast(bits.length ? "success" : "info", bits.length ? bits.join(" · ") : "Up to date — nothing new since the last check");
      } else toast("success", "Refreshed");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  if (icon)
    return (
      <Button variant="ghost" size="icon" disabled={busy || disabled} onClick={() => void run()} title="Refresh orders" aria-label="Refresh orders">
        <RefreshCw className={cn(busy && "animate-spin")} />
      </Button>
    );
  return (
    <Button size="sm" variant="outline" disabled={busy || disabled} onClick={() => void run()} title="Quick: new orders and drop-off scans only (a few seconds)">
      <RefreshCw className={cn(busy && "animate-spin")} /> {busy ? "Refreshing…" : "Refresh"}
    </Button>
  );
}
