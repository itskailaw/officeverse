import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultAnswers, planSetup, setupErrors, shopLine, platformWords } from "../lib/data/setup.ts";
import { SEED_COMPANIES, SEED_DEPARTMENTS, SEED_EMPLOYEES } from "../lib/data/seed.ts";

const state = { companies: SEED_COMPANIES, departments: SEED_DEPARTMENTS, employees: SEED_EMPLOYEES };
const answers = (p = {}) => ({ ...defaultAnswers(SEED_EMPLOYEES), shopName: "Sarah's Kitchen", sells: "kitchen knives", ...p });

test("shop only: renames the shop, switches off the other businesses and their teams", () => {
  const out = planSetup(state, answers());
  const shop = out.companies.find((c) => c.id === "co-wgs")!;
  assert.equal(shop.name, "Sarah's Kitchen");
  assert.match(shop.description, /kitchen knives/);
  assert.equal(out.companies.find((c) => c.id === "co-artides")!.active, false);
  assert.equal(out.companies.find((c) => c.id === "co-amare")!.active, false);
  assert.equal(out.departments.find((d) => d.id === "dept-wgs")!.name, "Sarah's Kitchen E-Commerce");
  const artidesStaff = out.employees.filter((e) => e.departmentId === "dept-artides");
  assert.ok(artidesStaff.length > 0 && artidesStaff.every((e) => !e.active));
  // shared teams stay
  assert.ok(out.employees.filter((e) => e.departmentId === "dept-finance").every((e) => e.active));
  assert.equal(out.settings.setupDone, true);
  assert.equal(out.settings.profile?.projects, null);
  // nothing is deleted
  assert.equal(out.employees.length, SEED_EMPLOYEES.length);
});

test("side businesses get their names, and unticked staff are switched off", () => {
  const a = answers({ projects: { on: true, name: "Sarah Reno", does: "kitchen renovation" }, staff: defaultAnswers(SEED_EMPLOYEES).staff.filter((id) => id !== "emp-ads") });
  const out = planSetup(state, a);
  assert.equal(out.companies.find((c) => c.id === "co-artides")!.name, "Sarah Reno");
  assert.equal(out.departments.find((d) => d.id === "dept-artides")!.active, true);
  assert.equal(out.employees.find((e) => e.id === "emp-ads")!.active, false);
  assert.equal(out.companies.find((c) => c.id === "co-amare")!.active, false);
});

test("settings: owner name, language, target and sample data", () => {
  const out = planSetup(state, answers({ ownerName: "  Sarah  ", language: "ms", salesTarget: 50000.4, sampleData: false }));
  assert.equal(out.settings.ceoName, "Sarah");
  assert.equal(out.settings.language, "ms");
  assert.equal(out.settings.salesTarget, 50000);
  assert.equal(out.settings.demoMode, false);
  assert.equal(planSetup(state, answers({ ownerName: "" })).settings.ceoName, "CEO");
});

test("errors: shop name, side business names, staff", () => {
  assert.deepEqual(setupErrors(answers()), []);
  assert.equal(setupErrors(answers({ shopName: "  " })).length, 1);
  assert.equal(setupErrors(answers({ services: { on: true, name: "", does: "" } })).length, 1);
  assert.equal(setupErrors(answers({ staff: [] })).length, 1);
});

test("the AI staff's description of the shop", () => {
  const p = planSetup(state, answers({ platforms: ["shopee"] })).settings.profile;
  assert.equal(shopLine(p, "fallback"), "Sarah's Kitchen (kitchen knives, sold on Shopee Malaysia)");
  assert.equal(shopLine(undefined, "fallback"), "fallback");
  assert.equal(platformWords([]), "online marketplaces");
  assert.equal(platformWords(["lazada", "shopee"]), "Shopee and Lazada");
});

import { simpleStaff, fullStaff, ASSISTANT_ID } from "../lib/data/setup.ts";
test("Simple office: assistant and shop team only; empty shared rooms become spare", () => {
  const ids = simpleStaff(SEED_EMPLOYEES, answers());
  assert.ok(ids.includes(ASSISTANT_ID));
  assert.ok(ids.includes("emp-orders") && ids.includes("emp-ops"));
  assert.ok(!ids.includes("emp-fin") && !ids.includes("emp-it") && !ids.includes("emp-cd") && !ids.includes("emp-recep"));
  const out = planSetup(state, answers({ staff: ids }));
  const dept = (id: string) => out.departments.find((d) => d.id === id)!;
  assert.equal(dept("dept-finance").active, false);
  assert.equal(dept("dept-marketing").active, false);
  assert.equal(dept("dept-it").active, false);
  assert.equal(dept("dept-exec").active, true);
  assert.equal(dept("dept-wgs").active, true);
  assert.equal(out.employees.filter((e) => e.active && e.id !== "ceo").length, ids.length);
});

test("Simple office keeps the team of a side business that is switched on", () => {
  const a = answers({ projects: { on: true, name: "Sarah Reno", does: "" } });
  const ids = simpleStaff(SEED_EMPLOYEES, a);
  assert.ok(ids.includes("emp-pc") && !ids.includes("emp-translator"));
  assert.equal(fullStaff(SEED_EMPLOYEES).length, SEED_EMPLOYEES.filter((e) => e.id !== "ceo").length);
});

import { personaliseCeoSuite } from "../lib/data/setup.ts";
import { DEFAULT_LAYOUT } from "../lib/office/layout.ts";
test("new owner's CEO suite: no sneaker wall, cabinet with their name", () => {
  const out = personaliseCeoSuite(DEFAULT_LAYOUT.furniture, "Sarah's Kitchen", 2026);
  assert.equal(out.find((f) => f.id === "ceo-sneakers")!.type, "planter_divider");
  const cab = out.find((f) => f.id === "ceo-trophies")!;
  assert.equal(cab.type, "ceo_cabinet");
  assert.equal(cab.label, "Sarah's Kitchen · Est. 2026");
  assert.ok(!out.some((f) => f.type === "sneaker_wall"));
  assert.equal(out.length, DEFAULT_LAYOUT.furniture.length);
});

import { ceoExtrasOn, defaultFurniture, furnishCeoOffice, missingDefaults } from "../lib/data/setup.ts";
import { CEO_EXTRA_IDS, CEO_EXTRAS } from "../lib/office/layout.ts";
test("a new owner's CEO office starts bare, and pieces they took out stay out", () => {
  const profile = { shop: { name: "Sarah's Kitchen" } } as never;
  const bare = furnishCeoOffice(defaultFurniture({ profile }), { profile }, []);
  const ceo = bare.furniture.filter((f) => f.roomId === "ceo").map((f) => f.id).sort();
  assert.deepEqual(ceo, ["ceo-desk", "ceo-pendant", "ceo-rug"]);
  assert.deepEqual(ceoExtrasOn(bare.furniture), []);
  // reloading never puts them back
  assert.deepEqual(missingDefaults(bare.furniture, { profile, removedFurniture: bare.removedFurniture }), []);
  // adding the cabinet brings the personalised one, in its usual spot
  const one = furnishCeoOffice(bare.furniture, { profile, removedFurniture: bare.removedFurniture }, ["cabinet"]);
  const cab = one.furniture.find((f) => f.id === "ceo-trophies")!;
  assert.equal(cab.type, "ceo_cabinet");
  assert.deepEqual(ceoExtrasOn(one.furniture), ["cabinet"]);
  assert.ok(!one.removedFurniture.includes("ceo-trophies"));
  // everything back
  const all = furnishCeoOffice(one.furniture, { profile, removedFurniture: one.removedFurniture }, CEO_EXTRAS.map((x) => x.key));
  assert.equal(all.removedFurniture.length, 0);
  assert.ok(CEO_EXTRA_IDS.every((id) => all.furniture.some((f) => f.id === id)));
  assert.equal(all.furniture.length, DEFAULT_LAYOUT.furniture.length);
});

test("an office made before the wizard keeps its full CEO suite", () => {
  assert.equal(defaultFurniture({}).length, DEFAULT_LAYOUT.furniture.length);
  assert.equal(ceoExtrasOn(DEFAULT_LAYOUT.furniture).length, CEO_EXTRAS.length);
  assert.ok(defaultFurniture({}).some((f) => f.type === "sneaker_wall"));
});
