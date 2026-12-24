// Default OfficeVerse floor plan (v6, "Atrium Campus"). World units are metres; x runs east,
// z runs south (towards the default camera). The building is 52 m x 25 m plus a 5 m garden:
//
//   z 0-9    Marketing studio | WGS team | Warehouse & packing (racks → conveyor → van) | CEO Suite (z 0-10, by the car park)
//   z 9-17   Kopitiam | ──────── The Atrium: open-air courtyard, koi pond, stand-up stage ──────── | EA | Boardroom
//   z 15-25  Lobby | Artides | Amare | Game room | Finance | IT Lab / Surau
//   z 25-30  Garden strip (fenced, open to the sky)

import type { Door, FurnitureItem, OfficeLayout, Room, WallLine } from "../data/types.ts";

const PI = Math.PI;
const HALF = PI / 2;

export const OFFICE_W = 52;
export const OFFICE_D = 30;
/** Bump when the default floor plan changes; saved layouts from older versions are replaced. */
export const LAYOUT_VERSION = 6;
/** Rooms staff go to on breaks. */
export const BREAK_ROOMS = ["kopitiam", "game", "garden", "atrium"];
/** Restroom per gender (staff with no gender set don't visit; with no restroom in the plan, they take a normal break). */
export const RESTROOMS = { male: "wc-m", female: "wc-f" } as const;

export const ROOMS: Room[] = [
  // north row: studio · WGS team · warehouse · CEO suite (by the car park)
  { id: "marketing", name: "Marketing & Creative Studio", departmentId: "dept-marketing", x0: 0, z0: 0, x1: 12, z1: 9, floor: "carpet" },
  { id: "wgs", name: "Water Guardian Solution", departmentId: "dept-wgs", x0: 12, z0: 0, x1: 21, z1: 9, floor: "carpet" },
  { id: "warehouse", name: "Warehouse & Packing", departmentId: null, x0: 21, z0: 0, x1: 38, z1: 9, floor: "dark" },
  { id: "ceo", name: "CEO Suite", departmentId: "dept-exec", x0: 38, z0: 0, x1: 52, z1: 10, floor: "wood" },
  // middle: kopitiam · open-air atrium · executive wing
  { id: "kopitiam", name: "Kopitiam Pantry", departmentId: null, x0: 0, z0: 9, x1: 12, z1: 15, floor: "wood" },
  { id: "atrium", name: "The Atrium", departmentId: null, x0: 12, z0: 9, x1: 38, z1: 17, floor: "grass" },
  { id: "ea", name: "Executive Assistant", departmentId: null, x0: 38, z0: 10, x1: 43, z1: 17, floor: "carpet" },
  { id: "boardroom", name: "Boardroom “Kinabalu”", departmentId: null, x0: 43, z0: 10, x1: 52, z1: 17, floor: "wood" },
  // south row: lobby · studios · game room · finance · IT · surau
  { id: "reception", name: "Reception & Lobby", departmentId: null, x0: 0, z0: 15, x1: 12, z1: 25, floor: "tile" },
  { id: "artides", name: "Artides Home", departmentId: "dept-artides", x0: 12, z0: 17, x1: 20, z1: 25, floor: "carpet" },
  { id: "amare", name: "Amare Localization", departmentId: "dept-amare", x0: 20, z0: 17, x1: 26, z1: 25, floor: "carpet" },
  { id: "game", name: "Game Room", departmentId: null, x0: 26, z0: 17, x1: 38, z1: 25, floor: "dark" },
  { id: "finance", name: "Finance & Strategy", departmentId: "dept-finance", x0: 38, z0: 17, x1: 46, z1: 25, floor: "carpet" },
  { id: "it", name: "IT Lab", departmentId: "dept-it", x0: 46, z0: 17, x1: 52, z1: 22, floor: "dark" },
  { id: "surau", name: "Surau", departmentId: null, x0: 46, z0: 22, x1: 52, z1: 25, floor: "carpet" },
  { id: "garden", name: "Garden", departmentId: null, x0: 0, z0: 25, x1: 52, z1: 30, floor: "grass" },
];

export const WALLS: WallLine[] = [
  // exterior shell (garden edge is a low fence)
  { a: [0, 0], b: [52, 0], kind: "exterior" },
  { a: [52, 0], b: [52, 25], kind: "exterior" },
  { a: [0, 0], b: [0, 25], kind: "exterior" },
  { a: [0, 25], b: [0, 30], kind: "fence" },
  { a: [52, 25], b: [52, 30], kind: "fence" },
  { a: [0, 30], b: [52, 30], kind: "fence" },
  { a: [0, 25], b: [52, 25], kind: "glass" },
  // north row
  { a: [12, 0], b: [12, 9], kind: "glass" }, // studio | WGS team
  { a: [21, 0], b: [21, 9], kind: "glass" }, // WGS team | warehouse
  { a: [38, 0], b: [38, 10], kind: "interior" }, // warehouse | CEO
  { a: [0, 9], b: [12, 9], kind: "interior" }, // studio | kopitiam
  { a: [12, 9], b: [38, 9], kind: "glass" }, // north row onto the atrium
  // executive wing
  { a: [38, 10], b: [52, 10], kind: "interior" }, // CEO suite south wall
  { a: [38, 10], b: [38, 17], kind: "glass" }, // atrium | EA
  { a: [43, 10], b: [43, 17], kind: "glass" }, // EA | boardroom
  { a: [38, 17], b: [52, 17], kind: "interior" },
  // west wing
  { a: [12, 9], b: [12, 17], kind: "glass" }, // kopitiam/lobby onto the atrium
  { a: [0, 15], b: [6, 15], kind: "interior" }, // kopitiam | lobby lounge
  { a: [6, 15], b: [12, 15], kind: "glass" }, // kopitiam | lobby
  // south row
  { a: [12, 17], b: [38, 17], kind: "glass" }, // studios + game room onto the atrium
  { a: [12, 17], b: [12, 25], kind: "interior" }, // lobby | Artides
  { a: [20, 17], b: [20, 25], kind: "glass" },
  { a: [26, 17], b: [26, 25], kind: "glass" },
  { a: [38, 17], b: [38, 25], kind: "interior" }, // game room | finance
  { a: [46, 17], b: [46, 25], kind: "interior" }, // finance | IT + surau
  { a: [46, 22], b: [52, 22], kind: "interior" }, // IT | surau
];

export const DOORS: Door[] = [
  // atrium arches
  { id: "arch-kopitiam", x: 12, z: 12, axis: "z", width: 2.4, open: true },
  { id: "arch-lobby", x: 12, z: 16.1, axis: "z", width: 1.6, open: true },
  { id: "arch-wgs", x: 16.5, z: 9, axis: "x", width: 2.4, open: true },
  { id: "arch-warehouse", x: 29.5, z: 9, axis: "x", width: 3, open: true },
  { id: "arch-ea", x: 38, z: 13.5, axis: "z", width: 2.2, open: true },
  { id: "arch-game", x: 30, z: 17, axis: "x", width: 3, open: true },
  { id: "door-artides", x: 16, z: 17, axis: "x", width: 1.6 },
  { id: "door-amare", x: 23, z: 17, axis: "x", width: 1.6 },
  // west wing
  { id: "arch-studio", x: 9, z: 9, axis: "x", width: 2.4, open: true },
  { id: "door-studio-wgs", x: 12, z: 6.5, axis: "z", width: 1.4 },
  { id: "arch-reception", x: 9, z: 15, axis: "x", width: 2.4, open: true },
  // WGS team ↔ warehouse
  { id: "door-warehouse", x: 21, z: 7.6, axis: "z", width: 1.6 },
  // executive wing
  { id: "door-ceo", x: 39.5, z: 10, axis: "x", width: 1.6 },
  { id: "door-board", x: 43, z: 15.6, axis: "z", width: 1.4 },
  { id: "door-finance", x: 41.5, z: 17, axis: "x", width: 1.6 },
  { id: "door-it", x: 46, z: 18.4, axis: "z", width: 1.4 },
  { id: "door-surau", x: 46, z: 23.6, axis: "z", width: 1 },
  // loading bay: an opening in the north wall for the roller door and the van
  { id: "dock-door", x: 35.6, z: 0, axis: "x", width: 3.2, open: true },
  // outside
  { id: "door-entrance", x: 5, z: 25, axis: "x", width: 2.4 },
  { id: "gate-garden", x: 5, z: 30, axis: "x", width: 2.4, open: true },
];

/** A pair of desks facing each other across a shared divider. */
function pod(prefix: string, roomId: string, x: number, zNorth: number, n1: number | string, n2: number | string): FurnitureItem[] {
  return [
    { id: `${prefix}-${n1}`, type: "workstation", roomId, x, z: zNorth, rot: 0 },
    { id: `${prefix}-${n2}`, type: "workstation", roomId, x, z: zNorth + 0.75, rot: PI },
  ];
}

const f = (id: string, type: FurnitureItem["type"], roomId: string, x: number, z: number, rot = 0, extra: Partial<FurnitureItem> = {}): FurnitureItem => ({
  id,
  type,
  roomId,
  x,
  z,
  rot,
  ...extra,
});

export const FURNITURE: FurnitureItem[] = [
  // ── CEO suite (walnut & brass, trophy corner, next to your parking bay) ──
  f("ceo-rug", "rug", "ceo", 45, 4, 0, { size: [4.6, 3.4] }),
  f("ceo-desk", "exec_desk", "ceo", 45, 3.6, 0),
  f("ceo-jersey-8", "jersey_frame", "ceo", 41.6, 0.12, 0, { color: "1" }),
  f("ceo-trophies", "showcase_cabinet", "ceo", 45, 0.4, 0, { size: [3.4, 0.6], label: "Small steps, every day." }),
  f("ceo-jersey-24", "jersey_frame", "ceo", 48.4, 0.12, 0, { color: "10" }),
  f("ceo-screen", "perf_screen", "ceo", 51.65, 3, -HALF),
  f("ceo-sneakers", "sneaker_wall", "ceo", 38.3, 7.6, HALF, { size: [3.8, 0.5] }),
  f("ceo-aquarium", "aquarium", "ceo", 38.35, 3.2, HALF, { size: [3.2, 0.6] }),
  f("ceo-frames", "photo_frames", "ceo", 47, 9.86, PI),
  f("ceo-visitor-1", "visitor_chair", "ceo", 45.8, 5.45, PI),
  f("ceo-visitor-2", "visitor_chair", "ceo", 44.2, 5.45, PI),
  f("ceo-court", "court_rug", "ceo", 48.4, 7.6, 0, { size: [5.2, 3.6] }),
  f("ceo-sofa", "sofa", "ceo", 51.4, 7.6, -HALF, { color: "#3b2a6b" }),
  f("ceo-coffee", "coffee_table", "ceo", 50.15, 7.6, HALF),
  f("ceo-arm", "armchair", "ceo", 48.5, 7.6, HALF),
  f("ceo-hoop", "mini_hoop", "ceo", 51.82, 5.4, -HALF),
  f("ceo-plant-1", "plant", "ceo", 51.5, 0.5),
  f("ceo-plant-2", "plant", "ceo", 38.6, 0.5),
  f("ceo-plant-3", "plant", "ceo", 51.5, 9.5),
  f("ceo-pendant", "pendant_light", "ceo", 45, 3.6),

  // ── Executive assistant (Sophia) — the lobby of the executive wing ──
  f("reception-desk", "reception_desk", "ea", 40.6, 12.6, -HALF),
  f("ea-plant-1", "plant", "ea", 38.5, 16.5),
  f("ea-plant-2", "plant", "ea", 42.5, 16.4),
  f("ea-trophies", "trophy_wall", "ea", 41.75, 10.2, 0, { size: [2.2, 0.35] }),
  f("ea-art", "wall_art", "ea", 42.85, 12.6, -HALF, { color: "#7c3aed" }),

  // ── Boardroom “Kinabalu” ──
  f("meeting-table", "meeting_table", "boardroom", 47.5, 13.5, 0),
  f("meet-screen", "tv_screen", "boardroom", 51.7, 13.5, -HALF),
  f("meet-pendant-1", "pendant_light", "boardroom", 46.1, 13.5),
  f("meet-pendant-2", "pendant_light", "boardroom", 47.5, 13.5),
  f("meet-pendant-3", "pendant_light", "boardroom", 48.9, 13.5),
  f("meet-plant-1", "plant", "boardroom", 51.5, 10.5),
  f("meet-plant-2", "plant", "boardroom", 51.5, 16.5),
  f("meet-art", "wall_art", "boardroom", 47.5, 10.12, 0, { color: "#1e3a5f" }),

  // ── Water Guardian team office ──
  ...pod("ws-wgs", "wgs", 14.6, 2.2, 1, 2),
  ...pod("ws-wgs", "wgs", 18.4, 2.2, 3, 4),
  ...pod("ws-wgs", "wgs", 14.6, 5.6, 5, 6),
  f("wgs-cab-1", "filing_cabinet", "wgs", 20.5, 0.3),
  f("wgs-board", "whiteboard", "wgs", 20.85, 4, -HALF),
  f("booth-1", "phone_booth", "wgs", 18.6, 6.6, 0),
  f("wgs-art", "wall_art", "wgs", 13.6, 0.12, 0, { color: "#0ea5e9" }),
  f("wgs-standee", "standee", "wgs", 13, 8.4),
  f("wgs-plant-1", "plant", "wgs", 20.5, 8.5),

  // ── Warehouse & packing (racks → conveyor → packing → van) ──
  f("rack-1", "pallet_rack", "warehouse", 23.1, 0.6, 0),
  f("rack-2", "pallet_rack", "warehouse", 26, 0.6, 0),
  f("rack-3", "pallet_rack", "warehouse", 28.9, 0.6, 0),
  f("wgs-shelf", "product_shelf", "warehouse", 31.5, 0.35),
  f("wh-conveyor", "conveyor", "warehouse", 27.4, 3.7, 0, { size: [9.6, 0.9] }),
  f("wgs-packing", "packing_table", "warehouse", 25.4, 6.3),
  f("wgs-packing-2", "packing_table", "warehouse", 29.2, 6.3),
  f("wgs-parcels", "parcel_stack", "warehouse", 32.9, 7.6),
  f("wgs-parcels-2", "parcel_stack", "warehouse", 34.2, 8),
  f("wgs-printer", "printer", "warehouse", 22.2, 8.3, PI),
  f("wh-door", "roller_door", "warehouse", 35.6, 0.1, 0),
  f("wh-van", "delivery_van", "warehouse", 35.6, 3.5, PI),
  f("wh-lines-aisle", "floor_lines", "warehouse", 27, 2.25, 0, { size: [9.4, 1.9] }),
  f("wh-lines-pack", "floor_lines", "warehouse", 27.3, 6.35, 0, { size: [6.4, 2.1] }),
  f("wh-lines-bay", "floor_lines", "warehouse", 35.6, 3.6, 0, { size: [3.2, 6.6], color: "hatch" }),
  f("wh-pallet-1", "pallet", "warehouse", 37.2, 7.6, 0),
  f("wh-pallet-2", "pallet", "warehouse", 22.7, 5.6, 0),
  f("wh-board", "ship_board", "warehouse", 21.12, 3.2, HALF, { size: [2.4, 0.1] }),
  f("wh-neon", "neon_sign", "warehouse", 25.2, 8.88, PI, { label: "SHIP IT", color: "#38bdf8", size: [2.4, 0.1] }),

  // ── Marketing & Creative Studio ──
  ...pod("ws-mkt", "marketing", 7.4, 2.2, 1, 2),
  ...pod("ws-mkt", "marketing", 10.6, 2.2, 3, 4),
  f("mkt-board", "whiteboard", "marketing", 4.4, 0.3),
  f("mkt-books", "bookshelf", "marketing", 1.6, 0.3),
  f("mkt-set", "photo_set", "marketing", 1.1, 5.6, HALF),
  f("mkt-ring", "ring_light", "marketing", 3.7, 5.6, -HALF),
  f("mkt-camera", "camera_tripod", "marketing", 5.3, 4.9, -HALF),
  f("mkt-standee", "standee", "marketing", 6.4, 8.4),
  f("mkt-plant-1", "plant", "marketing", 0.5, 8.5),
  f("mkt-plant-2", "plant", "marketing", 11.5, 8.5),
  f("mkt-art", "wall_art", "marketing", 9, 0.12, 0, { color: "#ec4899" }),
  f("mkt-neon", "neon_sign", "marketing", 3, 8.88, PI, { label: "CREATE", color: "#22d3ee", size: [2.4, 0.1] }),

  // ── Kopitiam pantry ──
  f("kop-bar", "coffee_bar", "kopitiam", 0.65, 12, HALF),
  f("kop-counter", "pantry_counter", "kopitiam", 3.6, 9.33, 0),
  f("kop-fridge", "fridge", "kopitiam", 5.6, 9.45, 0),
  f("kop-vending", "vending_machine", "kopitiam", 11.5, 10, -HALF),
  f("kop-snacks", "snack_shelf", "kopitiam", 11.65, 14.3, -HALF),
  f("kop-table-1", "round_table", "kopitiam", 4.4, 12.4),
  f("kop-table-2", "round_table", "kopitiam", 8.2, 12.4),
  f("kop-pendant-1", "pendant_light", "kopitiam", 4.4, 12.4),
  f("kop-pendant-2", "pendant_light", "kopitiam", 8.2, 12.4),
  f("kop-cooler", "water_cooler", "kopitiam", 0.45, 14.4, HALF),
  f("kop-hang-1", "hanging_plant", "kopitiam", 2.2, 14.1),
  f("kop-hang-2", "hanging_plant", "kopitiam", 6.3, 10.6),
  f("kop-hang-3", "hanging_plant", "kopitiam", 10.2, 11.9),
  f("kop-neon", "neon_sign", "kopitiam", 2.6, 9.12, 0, { label: "KOPI ☕", color: "#f59e0b", size: [2.4, 0.1] }),

  // ── The Atrium (open-air courtyard: koi pond, stand-up stage, trees) ──
  f("atr-path-plaza", "paving", "atrium", 25, 13, 0, { size: [10.4, 5] }),
  f("atr-path-west", "paving", "atrium", 15.9, 11.5, 0, { size: [7.8, 1.1] }),
  f("atr-path-wgs", "paving", "atrium", 16.5, 10, 0, { size: [1.4, 2] }),
  f("atr-path-warehouse", "paving", "atrium", 29.5, 9.75, 0, { size: [1.6, 1.5] }),
  f("atr-path-east", "paving", "atrium", 34.1, 13.5, 0, { size: [7.8, 1.2] }),
  f("atr-path-south", "paving", "atrium", 15.9, 16, 0, { size: [7.8, 1] }),
  f("atr-path-artides", "paving", "atrium", 16, 16.75, 0, { size: [1.6, 0.5] }),
  f("atr-path-amare", "paving", "atrium", 23, 16.25, 0, { size: [1.6, 1.5] }),
  f("atr-path-game", "paving", "atrium", 30, 16.25, 0, { size: [2.8, 1.5] }),
  f("atr-pond", "koi_pond", "atrium", 25, 13, 0, { size: [6.6, 3.3] }),
  f("atr-stage", "stage", "atrium", 16.6, 13.4, 0),
  f("atr-bench-1", "bench", "atrium", 25, 9.85, 0),
  f("atr-bench-2", "bench", "atrium", 25, 16.15, PI),
  f("atr-bench-3", "bench", "atrium", 20.3, 13, HALF),
  f("atr-bench-4", "bench", "atrium", 29.7, 13, -HALF),
  f("atr-tree-1", "tree", "atrium", 21.4, 9.9),
  f("atr-tree-2", "tree", "atrium", 34.3, 9.8),
  f("atr-tree-3", "tree", "atrium", 20.4, 16.2),
  f("atr-tree-4", "palm", "atrium", 36.9, 16.2),
  f("atr-table-1", "round_table", "atrium", 31.9, 10.7),
  f("atr-table-2", "round_table", "atrium", 18.6, 10.6),
  f("atr-lamp-1", "lamp_post", "atrium", 21, 10.6),
  f("atr-lamp-2", "lamp_post", "atrium", 29, 10.6),
  f("atr-lamp-3", "lamp_post", "atrium", 21, 15.4),
  f("atr-lamp-4", "lamp_post", "atrium", 29, 15.4),
  f("atr-books", "bookshelf", "atrium", 37.7, 10.9, -HALF),
  f("atr-arm-1", "armchair", "atrium", 35.6, 10.7, HALF),
  f("atr-arm-2", "armchair", "atrium", 35.6, 12.1, HALF),
  f("atr-lamp", "floor_lamp", "atrium", 37.6, 12.1),
  f("atr-bean-1", "bean_bag", "atrium", 32.8, 15.9, PI, { color: "#f59e0b" }),
  f("atr-bean-2", "bean_bag", "atrium", 33.9, 15.9, PI, { color: "#8b5cf6" }),
  f("atr-plant-1", "palm", "atrium", 13.1, 10.1),
  f("atr-plant-2", "plant", "atrium", 37.5, 9.5),
  f("atr-plant-3", "plant", "atrium", 27, 16.5),
  f("atr-tower", "sales_tower", "atrium", 35.3, 15.7),

  // ── Reception & lobby ──
  f("rec-sofa-2", "sofa", "reception", 3, 15.75, 0, { color: "#1e3a5f" }),
  f("rec-coffee-2", "coffee_table", "reception", 3, 17.1, 0),
  f("rec-plant-4", "plant", "reception", 0.5, 15.5),
  f("lobby-desk", "reception_desk", "reception", 8, 21, 0),
  f("rec-sofa", "sofa", "reception", 0.6, 22.6, HALF),
  f("rec-coffee", "coffee_table", "reception", 1.85, 22.6, HALF),
  f("rec-logo", "tv_screen", "reception", 11.75, 21.6, -HALF),
  f("rec-eotm", "eotm_frame", "reception", 11.92, 19.2, -HALF),
  f("rec-umbrellas", "umbrella_stand", "reception", 7.2, 24.6, 0),
  f("rec-plant-1", "plant", "reception", 6.6, 15.5),
  f("rec-plant-2", "plant", "reception", 0.5, 24.5),
  f("rec-plant-3", "plant", "reception", 11.5, 24.5),
  f("rec-pendant-1", "pendant_light", "reception", 7.2, 21),
  f("rec-pendant-2", "pendant_light", "reception", 8.8, 21),
  f("rec-lamp", "floor_lamp", "reception", 11.5, 17.6),
  f("rec-greenwall", "green_wall", "reception", 3, 15.13, 0, { size: [5.2, 0.25] }),

  // ── Artides Home (showroom studio) ──
  ...pod("ws-art", "artides", 14.3, 19.2, 1, 2),
  ...pod("ws-art", "artides", 17.7, 19.2, 3, 4),
  f("art-display", "kitchen_counter", "artides", 16, 24.4, PI, { size: [3, 0.65], color: "#8a5a35" }),
  f("art-samples", "material_wall", "artides", 12.3, 22.6, HALF),
  f("art-standee", "standee", "artides", 19.4, 17.6),
  f("art-plant-1", "plant", "artides", 19.5, 24.5),
  f("art-plant-2", "plant", "artides", 12.5, 17.5),

  // ── Amare Localization (studio + recording booth) ──
  ...pod("ws-ama", "amare", 23, 19.2, 1, 2),
  f("ama-books", "bookshelf", "amare", 20.3, 22.6, HALF),
  f("ama-map", "wall_art", "amare", 25.85, 21.4, -HALF, { color: "map", size: [2.4, 0.1] }),
  f("ama-table", "round_table", "amare", 22.6, 23.3),
  f("ama-booth", "phone_booth", "amare", 25, 24, 0),
  f("ama-plant-1", "plant", "amare", 20.5, 24.5),
  f("ama-plant-2", "plant", "amare", 25.5, 17.5),

  // ── Game room ──
  f("game-court", "court", "game", 30.6, 22.1, 0, { size: [6.4, 4.8] }),
  f("game-hoop", "hoop", "game", 26.35, 22.1, HALF),
  f("game-pingpong", "ping_pong", "game", 35, 19.4, 0),
  f("game-foosball", "foosball", "game", 35.4, 23.3, 0),
  f("game-arcade-1", "arcade", "game", 37.55, 18.1, -HALF, { color: "#ec4899" }),
  f("game-arcade-2", "arcade", "game", 37.55, 19.2, -HALF, { color: "#22d3ee" }),
  f("game-sofa", "sofa", "game", 37.45, 23.3, -HALF, { color: "#4c1d95" }),
  f("game-bean-1", "bean_bag", "game", 33.2, 24.4, PI, { color: "#fdb927" }),
  f("game-pendant", "pendant_light", "game", 35, 19.4),
  f("game-neon", "neon_sign", "game", 34, 17.12, 0, { label: "PLAY", color: "#ec4899", size: [2.6, 0.1] }),

  // ── Finance & Strategy ──
  ...pod("ws-fin", "finance", 40.3, 19.1, 1, 2),
  ...pod("ws-fin", "finance", 43.7, 19.1, 3, 4),
  ...pod("ws-spare", "finance", 40.3, 22.3, 1, 2),
  f("fin-books", "bookshelf", "finance", 43.6, 24.6, PI),
  f("fin-chart", "tv_screen", "finance", 38.15, 21.6, HALF),
  f("fin-huddle", "standing_table", "finance", 44, 22.6),
  f("fin-plant", "plant", "finance", 45.5, 17.5),
  f("fin-standee", "standee", "finance", 38.6, 17.6),

  // ── IT Lab ──
  f("ws-it-1", "workstation", "it", 48.6, 19.2, 0),
  f("it-rack-1", "server_rack", "it", 51.4, 17.7, -HALF),
  f("it-rack-2", "server_rack", "it", 51.4, 18.5, -HALF),
  f("it-rack-3", "server_rack", "it", 51.4, 19.3, -HALF),
  f("it-rack-4", "server_rack", "it", 51.4, 20.1, -HALF),
  f("it-robot", "robot_arm", "it", 48.8, 21.4, PI),
  f("it-3d", "printer_3d", "it", 50.4, 21.4, PI),
  f("it-plant", "plant", "it", 46.5, 21.5),

  // ── Surau: prayer mats facing the qibla wall, shoe rack by the door, Quran shelf ──
  f("surau-mat-1", "prayer_mat", "surau", 49.6, 23.1, -HALF, { color: "#065f46" }),
  f("surau-mat-2", "prayer_mat", "surau", 49.6, 24.05, -HALF, { color: "#7f1d1d" }),
  f("surau-mat-3", "prayer_mat", "surau", 50.9, 23.1, -HALF, { color: "#1e3a8a" }),
  f("surau-mat-4", "prayer_mat", "surau", 50.9, 24.05, -HALF, { color: "#065f46" }),
  f("surau-qibla", "qibla_sign", "surau", 51.94, 23.55, -HALF),
  f("surau-shoes", "shoe_rack", "surau", 47.2, 24.75, PI),
  f("surau-quran", "quran_stand", "surau", 51.7, 24.6, -HALF),
  f("surau-plant", "plant", "surau", 51.7, 22.5),

  // ── Garden ──
  f("gar-hammock-1", "hammock", "garden", 1.9, 27.6, 0),
  f("gar-hammock-2", "hammock", "garden", 9.5, 27.6, 0),
  f("gar-pod-1", "nap_pod", "garden", 17, 27.8, 0),
  f("gar-pod-2", "nap_pod", "garden", 19.2, 27.8, 0),
  f("gar-pod-3", "nap_pod", "garden", 21.4, 27.8, 0),
  f("gar-bbq", "bbq", "garden", 28, 28.6, 0),
  f("gar-bench-1", "bench", "garden", 32, 28.9, PI),
  f("gar-bench-2", "bench", "garden", 36, 28.9, PI),
  f("gar-bench-3", "bench", "garden", 40, 28.9, PI),
  f("gar-plant-1", "plant", "garden", 12.6, 29.3),
  f("gar-plant-2", "plant", "garden", 25.6, 29.3),
  f("gar-plant-3", "plant", "garden", 43.5, 27.5),
  f("gar-plant-4", "plant", "garden", 46.5, 28.6),
  f("gar-plant-5", "plant", "garden", 51.4, 27.6),
  // sky deck on stilts over the east garden, stairs at its west end
  f("gar-deck", "sky_deck", "garden", 46.8, 27.6, 0, { size: [8.6, 3.8] }),
  f("gar-deck-stairs", "deck_stairs", "garden", 41.6, 26.4, 0, { size: [1.8, 1.1] }),
];

export const DEFAULT_LAYOUT: OfficeLayout = {
  width: OFFICE_W,
  depth: OFFICE_D,
  rooms: ROOMS,
  walls: WALLS,
  doors: DOORS,
  furniture: FURNITURE,
};

export const CEO_DESK_ID = "ceo-desk";

/** The CEO office's optional pieces. A new owner starts with only the desk, rug and lamp, and adds these in Settings → CEO. */
export const CEO_EXTRAS: { key: string; label: string; ids: string[] }[] = [
  { key: "visitors", label: "Visitor chairs", ids: ["ceo-visitor-1", "ceo-visitor-2"] },
  { key: "cabinet", label: "Display cabinet", ids: ["ceo-trophies"] },
  { key: "screen", label: "Sales screen", ids: ["ceo-screen"] },
  { key: "frames", label: "Photo frames", ids: ["ceo-frames"] },
  { key: "lounge", label: "Sofa corner", ids: ["ceo-sofa", "ceo-coffee", "ceo-arm"] },
  { key: "plants", label: "Plants", ids: ["ceo-plant-1", "ceo-plant-2", "ceo-plant-3", "ceo-sneakers"] },
  { key: "aquarium", label: "Aquarium", ids: ["ceo-aquarium"] },
  { key: "court", label: "Mini basketball court", ids: ["ceo-court", "ceo-hoop"] },
  { key: "jerseys", label: "Framed jerseys", ids: ["ceo-jersey-8", "ceo-jersey-24"] },
];
export const CEO_EXTRA_IDS = CEO_EXTRAS.flatMap((x) => x.ids);
export const MEETING_TABLE_ID = "meeting-table";
export const CEO_MEETING_SEAT_INDEX = 9;

export function roomAt(rooms: Room[], x: number, z: number): Room | undefined {
  // prefer non-corridor rooms
  return rooms.find((r) => r.id !== "corridor" && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ??
    rooms.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
}

/** Split wall lines around door openings into renderable / blocking segments. */
export function wallSegments(walls: WallLine[], doors: Door[]) {
  const segs: { a: [number, number]; b: [number, number]; kind: WallLine["kind"] }[] = [];
  for (const w of walls) {
    const horizontal = w.a[1] === w.b[1];
    const lo = horizontal ? Math.min(w.a[0], w.b[0]) : Math.min(w.a[1], w.b[1]);
    const hi = horizontal ? Math.max(w.a[0], w.b[0]) : Math.max(w.a[1], w.b[1]);
    const fixed = horizontal ? w.a[1] : w.a[0];
    const gaps = doors
      .filter((d) =>
        horizontal
          ? d.axis === "x" && Math.abs(d.z - fixed) < 0.01 && d.x > lo && d.x < hi
          : d.axis === "z" && Math.abs(d.x - fixed) < 0.01 && d.z > lo && d.z < hi,
      )
      .map((d) => {
        const c = horizontal ? d.x : d.z;
        return [c - d.width / 2, c + d.width / 2] as [number, number];
      })
      .sort((p, q) => p[0] - q[0]);
    let cur = lo;
    for (const [g0, g1] of gaps) {
      if (g0 > cur) segs.push(mk(cur, g0));
      cur = Math.max(cur, g1);
    }
    if (cur < hi) segs.push(mk(cur, hi));
    function mk(s: number, e: number) {
      return horizontal
        ? { a: [s, fixed] as [number, number], b: [e, fixed] as [number, number], kind: w.kind }
        : { a: [fixed, s] as [number, number], b: [fixed, e] as [number, number], kind: w.kind };
    }
  }
  return segs;
}

/**
 * Default pieces that moved within the same floor-plan version. A saved piece is moved only if it is still
 * exactly where the old default put it, so anything the CEO placed by hand stays put.
 */
const MOVED: { id: string; from: [number, number]; to: [number, number] }[] = [
  // Atrium Campus touches: a table makes room for the lamp posts, the lobby lamp makes room for the green wall
  { id: "atr-table-2", from: [19.7, 10.6], to: [18.6, 10.6] },
  { id: "rec-lamp", from: [0.5, 19.2], to: [11.5, 17.6] },
  { id: "rec-sofa-2", from: [3, 15.55], to: [3, 15.75] },
  { id: "ea-plant-2", from: [42.5, 10.5], to: [42.5, 16.4] },
  { id: "rec-coffee-2", from: [3, 16.9], to: [3, 17.1] },
  // the bigger CEO desk: guest chairs step back
  { id: "ceo-visitor-1", from: [46.6, 5.4], to: [46.8, 5.85] },
  { id: "ceo-visitor-2", from: [45.4, 5.4], to: [45.2, 5.85] },
  // the surau took the east half of the library nook
  { id: "nook-books-2", from: [51.7, 22.6], to: [48.3, 22.6] },
  { id: "nook-rug", from: [48, 23], to: [46.3, 23.2] },
  { id: "nook-arm-1", from: [47, 23.6], to: [45.5, 23.8] },
  { id: "nook-arm-2", from: [49, 23.6], to: [47.2, 23.8] },
  { id: "nook-lamp", from: [51.5, 24.5], to: [44.5, 24.6] },
  // the restrooms moved out of the lobby again: lamp and plant go back
  { id: "rec-lamp", from: [8.5, 17.1], to: [8.5, 22.8] },
  { id: "rec-plant-4", from: [5.6, 20.15], to: [8.5, 24.5] },
  // the restrooms took the game room's north-west corner: the court and hoop shift south
  { id: "game-hoop", from: [18.35, 20], to: [18.35, 22] },
];
/** Default pieces that became a different piece of furniture (same id) — e.g. the hallway bikes became sofas. */
const SWAPPED: { id: string; fromType: string; to: { type: string; x: number; z: number; rot: number; color?: string } }[] = [
  { id: "atr-tree-4", fromType: "tree", to: { type: "palm", x: 36.9, z: 16.2, rot: 0 } },
  { id: "atr-plant-1", fromType: "plant", to: { type: "palm", x: 13.1, z: 10.1, rot: 0 } },
  { id: "cor-bike-1", fromType: "bike", to: { type: "sofa", x: 17, z: 14.52, rot: Math.PI, color: "#1e3a5f" } },
  { id: "cor-bike-2", fromType: "bike", to: { type: "sofa", x: 37.6, z: 14.52, rot: Math.PI, color: "#0f766e" } },
  { id: "cor-bike-3", fromType: "bike", to: { type: "sofa", x: 50.6, z: 14.52, rot: Math.PI, color: "#1e3a5f" } },
];
/** Default pieces that were removed (ids of an earlier draft). */
const REMOVED = new Set([
  // restrooms (taken out of the Atrium Campus plan)
  "wc-m-vanity", "wc-m-urinal-1", "wc-m-urinal-2", "wc-m-stall", "wc-f-vanity", "wc-f-stall-1", "wc-f-stall-2", "wc-m-sign", "wc-f-sign",
  "wcm-vanity", "wcm-urinal-1", "wcm-urinal-2", "wcm-stall", "wcf-vanity", "wcf-stall-1", "wcf-stall-2", "wc-sign-m", "wc-sign-f"]);
/** Default pieces whose size changed (only if the saved piece still has the old default size). */
const RESIZED: { id: string; from: [number, number]; to: { x?: number; z: number; size: [number, number] } }[] = [
  { id: "game-court", from: [8.2, 9.6], to: { z: 22, size: [8.2, 5.8] } },
  { id: "nook-rug", from: [3, 2], to: { x: 46.3, z: 23.2, size: [2.8, 2] } },
];
/** Saved pieces from the old CEO-suite tribute become the neutral trophy cabinet and team jerseys. */
const OLD_QUOTE = "Rest at the end, not in the middle.";
function retireTribute<T>(item: T): T {
  const f = item as unknown as { id: string; type?: string; color?: string; label?: string };
  if (f.type === "kobe_cabinet" || f.label === OLD_QUOTE) {
    return { ...item, type: f.type === "kobe_cabinet" ? "showcase_cabinet" : f.type, ...(f.label === OLD_QUOTE || !f.label ? { label: "Small steps, every day." } : {}) } as T;
  }
  if (f.type === "jersey_frame" && (f.color === "8" || f.color === "24")) return { ...item, color: f.color === "8" ? "1" : "10" } as T;
  return item;
}

export function applyLayoutMoves<T extends { id: string; x: number; z: number }>(furniture: T[]): T[] {
  return furniture.filter((f) => !REMOVED.has(f.id)).map((item) => {
    const f = retireTribute(item);
    const size = (f as unknown as { size?: [number, number] }).size;
    const rs = RESIZED.find((x) => x.id === f.id && size && size[0] === x.from[0] && size[1] === x.from[1]);
    if (rs) return { ...f, ...rs.to };
    const sw = SWAPPED.find((x) => x.id === f.id && (f as unknown as { type?: string }).type === x.fromType);
    if (sw) return { ...f, ...sw.to };
    const m = MOVED.find((x) => x.id === f.id && Math.abs(f.x - x.from[0]) < 0.01 && Math.abs(f.z - x.from[1]) < 0.01);
    return m ? { ...f, x: m.to[0], z: m.to[1] } : f;
  });
}
