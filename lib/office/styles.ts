// One-tap office looks. Each style sets the wall / trim / wood colours plus a floor and
// ground palette the 3D building reads. Pure, unit-tested.

import type { LightingMode, OfficeSettings } from "../data/types.ts";

export type OfficeStyle = "classic" | "modern" | "tropical" | "industrial" | "nightcity";

export interface StyleDef {
  label: string;
  emoji: string;
  blurb: string;
  wallColor: string;
  accentColor: string;
  floorWood: string;
  /** plain tiled floors */
  tile: string;
  /** how much carpets lean toward the style's tint (0..1) */
  carpetTint: string;
  carpetMix: number;
  /** lawn around the building */
  grass: string;
  /** neon strips along the wall tops */
  neon?: string;
  lighting?: LightingMode;
}

export const STYLES: Record<OfficeStyle, StyleDef> = {
  classic: { label: "Classic", emoji: "🏢", blurb: "The original bright office", wallColor: "#f1f5f9", accentColor: "#1e3a5f", floorWood: "#b07d4f", tile: "#f1f5f9", carpetTint: "#94a3b8", carpetMix: 0, grass: "#9fbf8f" },
  modern: { label: "Modern", emoji: "◻️", blurb: "White walls, pale oak, black trim", wallColor: "#fafafa", accentColor: "#18181b", floorWood: "#d8b98c", tile: "#f5f5f4", carpetTint: "#e7e5e4", carpetMix: 0.45, grass: "#a3c493" },
  tropical: { label: "Tropical", emoji: "🌴", blurb: "Warm teak, sea-green trim, lush lawn", wallColor: "#fdf6e3", accentColor: "#0f766e", floorWood: "#9a6b3f", tile: "#f3ead7", carpetTint: "#5eead4", carpetMix: 0.2, grass: "#7fbf63" },
  industrial: { label: "Industrial", emoji: "🏭", blurb: "Concrete grey, dark steel, walnut", wallColor: "#d6d3d1", accentColor: "#292524", floorWood: "#6b4a2f", tile: "#a8a29e", carpetTint: "#57534e", carpetMix: 0.35, grass: "#94ad84" },
  nightcity: { label: "Night city", emoji: "🌃", blurb: "Dark glass, neon trim, city lights", wallColor: "#334155", accentColor: "#a855f7", floorWood: "#3f2d22", tile: "#475569", carpetTint: "#6366f1", carpetMix: 0.3, grass: "#4d6b52", neon: "#22d3ee", lighting: "night" },
};

export const STYLE_IDS = Object.keys(STYLES) as OfficeStyle[];

export function styleOf(id: string | undefined | null): StyleDef {
  return STYLES[(id as OfficeStyle) ?? "classic"] ?? STYLES.classic;
}

/** The settings a style changes when you pick it. */
export function applyStyle(id: OfficeStyle): Partial<OfficeSettings> {
  const s = STYLES[id];
  const patch: Partial<OfficeSettings> = { officeStyle: id, wallColor: s.wallColor, accentColor: s.accentColor, floorWood: s.floorWood };
  if (s.lighting) patch.lighting = s.lighting;
  return patch;
}
