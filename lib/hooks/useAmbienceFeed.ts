"use client";

import { useEffect } from "react";
import { useAmbience } from "@/lib/audio/ambience";
import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useWeather } from "@/lib/office/weather";
import { resolveLighting } from "@/lib/office/lighting";

/** Tells the office-sounds engine what's going on (who's in, rain, night, walk mode) every few seconds. */
export function useAmbienceFeed() {
  const on = useAmbience((s) => s.on);
  useEffect(() => {
    if (!on) return;
    const push = () => {
      const o = useOffice.getState();
      const staff = o.employees.filter((e) => e.active);
      const busy = staff.length ? staff.filter((e) => e.status === "working" || e.status === "in_meeting").length / staff.length : 0;
      useAmbience.getState().update({
        busy: Math.max(0.15, busy),
        raining: !!useWeather.getState().w?.raining,
        night: resolveLighting(o.settings.lighting) === "night",
        close: useUI.getState().firstPerson,
      });
    };
    push();
    const id = window.setInterval(push, 4000);
    return () => window.clearInterval(id);
  }, [on]);
}
