"use client";

// What a spoken (or typed) command does — shared by "Hey Office" and the phone's talk button.

import { useOffice } from "@/lib/store/office-store";
import { useUI } from "@/lib/store/ui-store";
import { useLive } from "@/lib/integrations/client";
import { useMusic } from "@/lib/audio/music";
import { speakable } from "@/lib/hooks/useVoice";
import { SAYS, voiceCommand, type VoiceCmd } from "@/lib/office/voice-commands";
import { quickAnswer } from "@/lib/office/voice-quick";
import { sendChat } from "@/lib/ai/runner";
import { runBriefingShow } from "./BriefingShow";
import { openReplay } from "@/components/office/Replay";
import { openWelcome } from "./WelcomeBrief";
import { startDance } from "@/lib/office/dance";
import { runStandup } from "@/lib/hooks/useStaffTalk";
import { demoEcommerce } from "@/lib/data/demo";

export interface VoiceIO {
  /** show and say the answer */
  say: (text: string, who?: { female: boolean }) => void;
  /** waiting for a staff member's answer */
  thinking?: () => void;
  /** "never mind" */
  idle?: () => void;
  /** false in the Lite view: 3D-only commands explain where to find them */
  has3D: boolean;
}

export async function runVoiceCommand(text: string, io: VoiceIO): Promise<void> {
const staff = useOffice.getState().employees.filter((e) => e.active).map((e) => ({ id: e.id, name: e.name }));
return run(voiceCommand(text, staff), text, io);
}

const ONLY_3D = new Set(["tv", "show", "standup", "walk", "tour", "replay", "holo", "dance", "home", "light"]);

async function run(cmd: VoiceCmd, raw: string, io: VoiceIO): Promise<void> {
const reply = io.say;
if (!io.has3D && ONLY_3D.has(cmd.kind)) return reply("That one needs the full 3D office. Open it from the More tab.");
    const ui = useUI.getState();
    const office = useOffice.getState();
    const close = () => ui.set({ dialog: null, tv: false, firstPerson: false, tour: false });
    switch (cmd.kind) {
      case "stop":
        return io.idle?.();
      case "open": {
        const t = cmd.target;
        if (t === "glance") openWelcome();
        else if (t === "process" || t === "labels") ui.set({ dialog: "fulfil", fulfilStage: t === "process" ? "process" : "ship" });
        else if (t === "approvals") ui.set({ dialog: "dashboard", dashboardTab: "approvals" });
        else if (t === "team") ui.set({ dialog: "dashboard", dashboardTab: "team" });
        else if (t === "dashboard") ui.set({ dialog: "dashboard", dashboardTab: "overview" });
        else ui.set({ dialog: t });
        return reply(SAYS[t]);
      }
      case "close":
        close();
        return reply(SAYS.close);
      case "home":
        close();
        ui.camera({ kind: "reset" });
        return reply(SAYS.home);
      case "tv":
        ui.set({ dialog: null, tv: true });
        return reply(SAYS.tv);
      case "show":
        ui.set({ dialog: null });
        void runBriefingShow();
        return;
      case "standup":
        ui.set({ dialog: null });
        void runStandup();
        return reply(SAYS.standup);
      case "walk":
        ui.set({ dialog: null, firstPerson: true });
        return reply(SAYS.walk);
      case "tour":
        ui.set({ dialog: null, tour: true });
        return reply(SAYS.tour);
      case "replay":
        ui.set({ dialog: null });
        return reply(openReplay() ? SAYS.replay : "Nothing to replay yet today.");
      case "holo":
        ui.set({ holo: !ui.holo });
        return reply(SAYS.holo);
      case "dance":
        startDance();
        return reply(SAYS.dance);
      case "music":
        void useMusic.getState().toggle();
        return;
      case "light":
        office.updateSettings({ lighting: cmd.mode });
        return reply(SAYS[cmd.mode]);
      case "call":
        ui.set({ dialog: null, callWith: cmd.id });
        return;
      case "numbers": {
        const s = useLive.getState().summary;
        const e = !s && office.settings.demoMode ? demoEcommerce() : null;
        const a = quickAnswer(cmd.text, {
          today: s?.today ?? (e ? { revenue: e.today.shopee + e.today.lazada, orders: e.today.orders } : null),
        yesterday: s?.yesterday ?? (e ? { revenue: e.yesterday.shopee + e.yesterday.lazada, orders: e.yesterday.orders } : null),
            monthToDate: s?.monthToDate ?? (e ? { revenue: e.mtd, orders: 0 } : null),
          target: office.settings.salesTarget ?? null,
          toPack: s?.toPack ?? (e ? { readyToShip: e.parcels.shopee, processed: e.parcels.lazada, urgent: 0 } : null),
          adsBalance: s?.ads.shopee?.balance ?? null,
          approvals: office.approvals.filter((x) => x.status === "pending").length,
        });
        if (a) return reply(a);
        return run({ kind: "ask", id: null, text: raw }, raw, io);
      }
      case "ask": {
        const emp = office.employees.find((x) => x.id === (cmd.id ?? "emp-ea") && x.active) ?? office.employees.find((x) => x.active);
        if (!emp) return reply("Nobody's in the office right now.");
        io.thinking?.();
        office.addChatMessage({ employeeId: emp.id, role: "ceo", content: `🎙️ ${cmd.text}` });
        try {
          const r = await sendChat(
            emp.id,
            cmd.text,
            "The CEO asked you out loud ('Hey Office') and will HEAR your reply. Answer in one to three short spoken sentences, under 60 words. No markdown, lists, tables or emoji.",
          );
          useOffice.getState().addChatMessage({ employeeId: emp.id, role: "employee", content: r });
          return reply(speakable(r), { female: emp.gender === "female" });
        } catch {
          return reply("Sorry, I couldn't get an answer just now.");
        }
      }
    }
  }
