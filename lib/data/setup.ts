// First-run setup wizard: turns a new owner's answers into their office (pure — unit-tested).
//
// The office has three business "slots", each with its own room and team:
//   co-wgs      online shop (Shopee / Lazada)      — always on
//   co-artides  projects business (quotes, installs) — optional
//   co-amare    services business (jobs, deadlines)  — optional
// Shared departments (executive, finance, marketing, IT) serve all of them.

import type { Company, Department, Employee, FurnitureItem, OfficeSettings } from "./types.ts";
import { CEO_EXTRA_IDS, CEO_EXTRAS, DEFAULT_LAYOUT } from "../office/layout.ts";

export type Platform = "shopee" | "lazada";

export interface BusinessProfile {
  shop: { name: string; sells: string; platforms: Platform[] };
  projects: { name: string; does: string } | null;
  services: { name: string; does: string } | null;
}

export interface SetupAnswers {
  ownerName: string;
  language: "en" | "ms" | "zh";
  shopName: string;
  sells: string;
  platforms: Platform[];
  salesTarget: number | null;
  projects: { on: boolean; name: string; does: string };
  services: { on: boolean; name: string; does: string };
  /** ids of the staff to keep (everyone else is switched off, never deleted) */
  staff: string[];
  /** show clearly labelled sample numbers until a shop is connected */
  sampleData: boolean;
}

export const SLOT = { shop: "co-wgs", projects: "co-artides", services: "co-amare" } as const;
const SLOT_DEPT = { shop: "dept-wgs", projects: "dept-artides", services: "dept-amare" } as const;

/** Names for a business slot that's switched off (shown only when the owner adds it). */
export const SPARE = {
  shop: { name: "Online shop", about: "Sell on Shopee or Lazada." },
  projects: { name: "Projects business", about: "Projects, quotations and follow-ups." },
  services: { name: "Services business", about: "Client jobs and deadlines." },
} as const;

/** In an office made with the setup wizard, switched-off businesses and teams stay out of the lists. */
export function hiddenInLists(x: { active: boolean }, profile: unknown): boolean {
  return !!profile && !x.active;
}

const clean = (s: string, max = 60) => s.replace(/\s+/g, " ").trim().slice(0, max);

/** Readable list of platforms: "Shopee and Lazada", "Shopee", "online marketplaces". */
export function platformWords(p: Platform[]): string {
  const names = (["shopee", "lazada"] as const).filter((x) => p.includes(x)).map((x) => (x === "shopee" ? "Shopee" : "Lazada"));
  return names.length ? names.join(" and ") : "online marketplaces";
}

/** One line about the business for the AI staff: "Acme (kitchen knives, sold on Shopee and Lazada Malaysia)". */
export function shopLine(p: BusinessProfile | null | undefined, fallback: string): string {
  if (!p?.shop.name) return fallback;
  const what = p.shop.sells ? `${p.shop.sells}, ` : "";
  return `${p.shop.name} (${what}sold on ${platformWords(p.shop.platforms)} Malaysia)`;
}

/** Which business slot (if any) a department belongs to. */
export function slotOfDept(deptId: string | null | undefined): keyof typeof SLOT | null {
  for (const k of Object.keys(SLOT_DEPT) as (keyof typeof SLOT_DEPT)[]) if (SLOT_DEPT[k] === deptId) return k;
  return null;
}

/** The Executive Assistant: kept in every office (she sends the briefing and answers on Telegram). */
export const ASSISTANT_ID = "emp-ea";

/** "Simple" office: the assistant, the shop team, and the team of any side business that is switched on. */
export function simpleStaff(employees: Employee[], a: Pick<SetupAnswers, "projects" | "services">): string[] {
  const depts = new Set<string>([SLOT_DEPT.shop, ...(a.projects.on ? [SLOT_DEPT.projects] : []), ...(a.services.on ? [SLOT_DEPT.services] : [])]);
  return employees.filter((e) => e.id !== "ceo" && (e.id === ASSISTANT_ID || depts.has(e.departmentId))).map((e) => e.id);
}

/** Everyone (the "Full team" choice). */
export const fullStaff = (employees: Employee[]) => employees.filter((e) => e.id !== "ceo").map((e) => e.id);

/** Problems that stop the wizard moving on, per step (empty = fine). */
export function setupErrors(a: SetupAnswers): string[] {
  const out: string[] = [];
  if (!clean(a.shopName)) out.push("Enter your shop or brand name.");
  if (a.projects.on && !clean(a.projects.name)) out.push("Enter the name of your projects business, or switch it off.");
  if (a.services.on && !clean(a.services.name)) out.push("Enter the name of your services business, or switch it off.");
  if (a.salesTarget != null && (!Number.isFinite(a.salesTarget) || a.salesTarget < 0)) out.push("The monthly sales target must be a positive number.");
  if (!a.staff.length) out.push("Keep at least one staff member.");
  return out;
}

export interface SetupState {
  companies: Company[];
  departments: Department[];
  employees: Employee[];
}

/** Apply the answers: rename the business slots, switch off the unused ones and their teams, and fill in settings. */
export function planSetup(s: SetupState, a: SetupAnswers): SetupState & { settings: Partial<OfficeSettings> } {
  const shopName = clean(a.shopName);
  const sells = clean(a.sells, 120);
  const profile: BusinessProfile = {
    shop: { name: shopName, sells, platforms: a.platforms.filter((p) => p === "shopee" || p === "lazada") },
    projects: a.projects.on ? { name: clean(a.projects.name), does: clean(a.projects.does, 120) } : null,
    services: a.services.on ? { name: clean(a.services.name), does: clean(a.services.does, 120) } : null,
  };
  const on = { shop: true, projects: !!profile.projects, services: !!profile.services };
  const names = { shop: shopName, projects: profile.projects?.name ?? "", services: profile.services?.name ?? "" };
  const about = {
    shop: `Online shop — ${sells || "products"} on ${platformWords(profile.shop.platforms)}.`,
    projects: profile.projects ? `Projects business — ${profile.projects.does || "projects, quotations and follow-ups"}.` : "",
    services: profile.services ? `Services business — ${profile.services.does || "client jobs and deadlines"}.` : "",
  };

  const companies = s.companies.map((c) => {
    const k = (Object.keys(SLOT) as (keyof typeof SLOT)[]).find((x) => SLOT[x] === c.id);
    if (!k) return c;
    // a business that's switched off gets a plain name, so nothing of the starter office shows
    return on[k] ? { ...c, name: names[k], description: about[k], active: true } : { ...c, name: SPARE[k].name, description: SPARE[k].about, active: false };
  });
  const departments = s.departments.map((d) => {
    const k = slotOfDept(d.id);
    if (!k) return d;
    if (!on[k]) return { ...d, name: SPARE[k].name, description: SPARE[k].about, active: false };
    return { ...d, name: k === "shop" ? `${names.shop} E-Commerce` : names[k], description: about[k], active: true };
  });
  const keep = new Set(a.staff);
  // a shared team with nobody kept becomes a spare room
  const staffed = new Set(s.employees.filter((e) => keep.has(e.id)).map((e) => e.departmentId));
  for (let i = 0; i < departments.length; i++) {
    const d = departments[i];
    if (!slotOfDept(d.id) && d.active && !staffed.has(d.id)) departments[i] = { ...d, active: false };
  }
  const offDept = new Set(departments.filter((d) => !d.active).map((d) => d.id));
  const employees = s.employees.map((e) => {
    if (e.id === "ceo") return e;
    const active = keep.has(e.id) && !offDept.has(e.departmentId);
    return active === e.active ? e : { ...e, active };
  });

  const settings: Partial<OfficeSettings> = {
    setupDone: true,
    profile,
    ceoName: clean(a.ownerName, 40) || "CEO",
    language: a.language,
    demoMode: a.sampleData,
    ...(a.salesTarget && a.salesTarget > 0 ? { salesTarget: Math.round(a.salesTarget) } : {}),
  };
  return { companies, departments, employees, settings };
}

/** Starting answers for a fresh office: every staff member kept, both platforms, no side businesses. */
export function defaultAnswers(employees: Employee[]): SetupAnswers {
  return {
    ownerName: "",
    language: "en",
    shopName: "",
    sells: "",
    platforms: ["shopee", "lazada"],
    salesTarget: null,
    projects: { on: false, name: "", does: "" },
    services: { on: false, name: "", does: "" },
    staff: fullStaff(employees),
    sampleData: true,
  };
}

/**
 * The CEO suite for a new owner: the sneaker wall becomes a planter, and the cabinet behind the desk
 * shows books, a globe and awards with the shop's name on its plaque (offices made before the wizard keep theirs).
 */
export function personaliseCeoSuite<T extends Pick<FurnitureItem, "id" | "type">>(furniture: T[], shopName: string, year = new Date().getFullYear()): T[] {
  return furniture.map((f) => {
    if (f.id === "ceo-sneakers" && f.type === "sneaker_wall") return { ...f, type: "planter_divider", size: [3.8, 0.45] } as T;
    if (f.id === "ceo-trophies" && f.type === "showcase_cabinet") return { ...f, type: "ceo_cabinet", label: `${clean(shopName, 40) || "Our company"} · Est. ${year}` } as T;
    return f;
  });
}

/** The office's own default furniture: personalised for a wizard-made office, minus what the owner took out. */
export function defaultFurniture(settings: Pick<OfficeSettings, "profile" | "removedFurniture">): FurnitureItem[] {
  const shop = settings.profile?.shop.name;
  const all = shop ? personaliseCeoSuite(DEFAULT_LAYOUT.furniture, shop) : DEFAULT_LAYOUT.furniture;
  const gone = new Set(settings.removedFurniture ?? []);
  return all.filter((f) => !gone.has(f.id));
}

/** Default pieces missing from a saved layout (newly introduced ones), skipping those the owner removed. */
export function missingDefaults(furniture: { id: string }[], settings: Pick<OfficeSettings, "profile" | "removedFurniture">): FurnitureItem[] {
  const have = new Set(furniture.map((f) => f.id));
  return defaultFurniture(settings).filter((d) => !have.has(d.id));
}

/** Which CEO-office extras are in the room now. */
export function ceoExtrasOn(furniture: { id: string }[]): string[] {
  const have = new Set(furniture.map((f) => f.id));
  return CEO_EXTRAS.filter((x) => x.ids.every((id) => have.has(id))).map((x) => x.key);
}

/** Furnish the CEO office with exactly these extras (added back in their default spot, others taken out). */
export function furnishCeoOffice(
  furniture: FurnitureItem[],
  settings: Pick<OfficeSettings, "profile" | "removedFurniture">,
  keys: string[],
): { furniture: FurnitureItem[]; removedFurniture: string[] } {
  const off = new Set(CEO_EXTRAS.filter((x) => !keys.includes(x.key)).flatMap((x) => x.ids));
  const removedFurniture = [...(settings.removedFurniture ?? []).filter((id) => !CEO_EXTRA_IDS.includes(id)), ...off];
  const kept = furniture.filter((f) => !off.has(f.id));
  return { furniture: [...kept, ...missingDefaults(kept, { ...settings, removedFurniture })], removedFurniture };
}
