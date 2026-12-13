// "Hey Office" — what a spoken command means. Pure (tested in tests/voice-commands.test.ts).

import { normalize, quickIntent } from "./voice-quick.ts";

export type VoiceCmd =
  | { kind: "open"; target: "dashboard" | "process" | "labels" | "approvals" | "stock" | "settings" | "team" | "glance" }
  | { kind: "tv" | "show" | "standup" | "walk" | "tour" | "replay" | "holo" | "dance" | "music" | "close" | "home" | "stop" }
  | { kind: "light"; mode: "night" | "auto" }
  | { kind: "call"; id: string }
  | { kind: "numbers"; text: string }
  | { kind: "ask"; id: string | null; text: string };

const WAKE = /\b(?:hey|hi|hai|ok|okay|helo|hello)[\s,]+office\b[\s,.!?:]*/i;

/** The command after the wake phrase: null = no wake phrase heard, "" = woken, command still to come. */
export function afterWake(transcript: string): string | null {
  const m = WAKE.exec(transcript);
  if (!m) return null;
  return transcript.slice(m.index + m[0].length).trim();
}

const has = (t: string, ...ps: string[]) => ps.some((p) => t.includes(` ${p} `));

export function voiceCommand(text: string, staff: { id: string; name: string }[]): VoiceCmd {
  const t = normalize(text);
  const first = (name: string) => name.split(/\s+/)[0].toLowerCase();
  const person = staff.find((e) => t.includes(` ${first(e.name)} `));

  if (has(t, "never mind", "nevermind", "cancel", "stop listening", "go away", "tak apa")) return { kind: "stop" };
  if (person && has(t, "call", "video call", "facetime", "phone", "telefon")) return { kind: "call", id: person.id };
  if (person && has(t, "ask", "tell", "tanya", "beritahu")) {
    const m = new RegExp(`\\b${first(person.name)}\\b[\\s,]*(?:to|for|about|if|whether)?\\s*([\\s\\S]*)$`, "i").exec(text);
    return { kind: "ask", id: person.id, text: (m?.[1] ?? text).trim() || text };
  }
  if (has(t, "close", "exit", "back to the office", "tutup")) return { kind: "close" };
  if (has(t, "tv mode", "tv", "big screen")) return { kind: "tv" };
  if (has(t, "briefing show", "morning show", "present the briefing", "briefing")) return { kind: "show" };
  if (has(t, "stand up", "standup", "huddle")) return { kind: "standup" };
  if (has(t, "walk", "first person", "jalan")) return { kind: "walk" };
  if (has(t, "tour", "lawatan")) return { kind: "tour" };
  if (has(t, "replay", "rewind")) return { kind: "replay" };
  if (has(t, "hologram", "holo")) return { kind: "holo" };
  if (has(t, "dance", "party", "menari")) return { kind: "dance" };
  if (has(t, "music", "song", "muzik", "lagu")) return { kind: "music" };
  if (has(t, "night mode", "lights off", "make it night", "malam")) return { kind: "light", mode: "night" };
  if (has(t, "day mode", "lights on", "normal lighting", "siang")) return { kind: "light", mode: "auto" };
  if (has(t, "start view", "reset view", "home view")) return { kind: "home" };
  const opening = has(t, "open", "show", "go to", "take me to", "buka", "tunjuk");
  if (opening || t.trim().split(" ").length <= 3) {
    if (has(t, "print", "label", "labels", "airway", "awb", "to ship")) return { kind: "open", target: "labels" };
    if (has(t, "arrange", "drop off", "dropoff", "to process")) return { kind: "open", target: "process" };
    if (has(t, "approval", "approvals")) return { kind: "open", target: "approvals" };
    if (has(t, "stock", "inventory", "stok")) return { kind: "open", target: "stock" };
    if (has(t, "settings", "tetapan")) return { kind: "open", target: "settings" };
    if (has(t, "team", "scorecard", "scorecards", "staff")) return { kind: "open", target: "team" };
    if (has(t, "today", "at a glance", "summary")) return { kind: "open", target: "glance" };
    if (has(t, "dashboard", "papan")) return { kind: "open", target: "dashboard" };
  }
  if (quickIntent(text)) return { kind: "numbers", text };
  return { kind: "ask", id: person?.id ?? null, text };
}

/** What the office says back for a UI command. */
export const SAYS: Record<string, string> = {
  dashboard: "Here's the dashboard.",
  process: "Here are the orders to arrange.",
  labels: "Here are the parcels to ship.",
  approvals: "Here's what's waiting for you.",
  stock: "Here's the stock.",
  settings: "Opening settings.",
  team: "Here's the team.",
  glance: "Here's today at a glance.",
  tv: "TV mode on.",
  show: "Starting the morning briefing.",
  standup: "Calling everyone for the stand-up.",
  walk: "Walk mode. Use the arrow keys to move.",
  tour: "Starting the tour.",
  replay: "Here's today's replay.",
  holo: "Holograms toggled.",
  dance: "Dance break!",
  music: "Music toggled.",
  close: "Done.",
  home: "Back to the start view.",
  night: "Night mode.",
  auto: "Lighting follows Malaysia time.",
};
