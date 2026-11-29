"use client";

import { useEffect } from "react";
import { getSim } from "@/lib/office/runtime";
import { useMoments } from "@/lib/office/moments";
import { useOffice } from "@/lib/store/office-store";

const AWAY_MS = 2 * 3600_000;
/** decided once per page load (effects can run twice in development) */
let firstVisit: boolean | null = null;

/**
 * The team waves 👋 when the CEO opens the office (once per visit), and again when
 * they come back to the tab after being away for a couple of hours.
 */
export function useWelcomeWave() {
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wave = () => {
      if (useOffice.getState().settings.welcomeWave === false) return;
      const sim = getSim();
      const staff = [...sim.agents.values()].filter((a) => !a.isCEO && a.pose !== "held");
      // a ripple across the office rather than everyone at once
      staff
        .sort(() => Math.random() - 0.5)
        .forEach((a, i) => {
          timers.push(
            setTimeout(() => {
              a.waveT = 2.6;
              useMoments.getState().emote(a.id, "👋", 3200);
            }, 200 + i * 110),
          );
        });
    };

    if (firstVisit === null) {
      try {
        firstVisit = !sessionStorage.getItem("ov:welcomed");
        sessionStorage.setItem("ov:welcomed", "1");
      } catch {
        firstVisit = true;
      }
    }
    // give the office a moment to load and seat everyone
    if (firstVisit) timers.push(setTimeout(() => ((firstVisit = false), wave()), 3500));

    let hiddenAt = 0;
    const vis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) {
        hiddenAt = 0;
        timers.push(setTimeout(wave, 800));
      }
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      timers.forEach(clearTimeout);
    };
  }, []);
}
