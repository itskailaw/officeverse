// Furniture catalog: footprint, whether it blocks navigation, and the seats /
// standing spots it provides. Local frame: the item's "front" faces local +Z.
// Rotating by `rot` maps local (lx, lz) to world (lx cos r + lz sin r, -lx sin r + lz cos r).

import type { FurnitureItem, FurnitureType, Seat } from "../data/types.ts";

interface LocalSeat {
  lx: number;
  lz: number;
  /** facing in local frame (0 = local +Z) */
  f: number;
  /** approach point in local frame */
  alx: number;
  alz: number;
  kind: Seat["kind"];
  sit: boolean;
}

export interface CatalogEntry {
  label: string;
  size: [number, number]; // [width (local x), depth (local z)]
  blocks: boolean;
  seats: LocalSeat[];
  movable: boolean;
}

const deskSeat = (kind: Seat["kind"], back = 0.62): LocalSeat => ({
  lx: 0,
  lz: -back,
  f: 0,
  alx: 0,
  alz: -back - 0.45,
  kind,
  sit: true,
});

const meetingSeats = (): LocalSeat[] => {
  const seats: LocalSeat[] = [];
  for (const lx of [-1.8, -0.6, 0.6, 1.8]) {
    seats.push({ lx, lz: -1.25, f: 0, alx: lx, alz: -1.75, kind: "meeting", sit: true });
  }
  for (const lx of [-1.8, -0.6, 0.6, 1.8]) {
    seats.push({ lx, lz: 1.25, f: Math.PI, alx: lx, alz: 1.75, kind: "meeting", sit: true });
  }
  seats.push({ lx: -3.2, lz: 0, f: Math.PI / 2, alx: -3.65, alz: 0, kind: "meeting", sit: true });
  // index 9: head of table, reserved for the CEO
  seats.push({ lx: 3.2, lz: 0, f: -Math.PI / 2, alx: 3.65, alz: 0, kind: "meeting", sit: true });
  return seats;
};

export const CATALOG: Record<FurnitureType, CatalogEntry> = {
  workstation: { label: "Workstation", size: [1.4, 0.7], blocks: true, seats: [deskSeat("workstation")], movable: true },
  exec_desk: { label: "Executive desk", size: [2.6, 1.3], blocks: true, seats: [deskSeat("ceo", 0.85)], movable: true },
  reception_desk: { label: "Reception desk", size: [3.2, 0.7], blocks: true, seats: [deskSeat("workstation")], movable: true },
  meeting_table: { label: "Meeting table", size: [5.2, 1.6], blocks: true, seats: meetingSeats(), movable: true },
  sofa: {
    label: "Sofa",
    size: [2.0, 0.9],
    blocks: true,
    seats: [
      { lx: -0.5, lz: 0.1, f: 0, alx: -0.5, alz: 0.85, kind: "lounge", sit: true },
      { lx: 0.5, lz: 0.1, f: 0, alx: 0.5, alz: 0.85, kind: "lounge", sit: true },
    ],
    movable: true,
  },
  armchair: {
    label: "Armchair",
    size: [0.9, 0.9],
    blocks: true,
    seats: [{ lx: 0, lz: 0.05, f: 0, alx: 0, alz: 0.85, kind: "lounge", sit: true }],
    movable: true,
  },
  visitor_chair: {
    label: "Visitor chair",
    size: [0.55, 0.55],
    blocks: false,
    seats: [{ lx: 0, lz: 0, f: 0, alx: 0, alz: 0.5, kind: "visitor", sit: true }],
    movable: true,
  },
  round_table: {
    label: "Round table",
    size: [1.0, 1.0],
    blocks: true,
    seats: [
      { lx: -0.85, lz: 0, f: Math.PI / 2, alx: -1.3, alz: 0, kind: "lounge", sit: true },
      { lx: 0.85, lz: 0, f: -Math.PI / 2, alx: 1.3, alz: 0, kind: "lounge", sit: true },
    ],
    movable: true,
  },
  kitchen_counter: {
    label: "Pantry counter",
    size: [2.6, 0.65],
    blocks: true,
    seats: [{ lx: -0.5, lz: 0.75, f: Math.PI, alx: -0.5, alz: 0.75, kind: "lounge", sit: false }],
    movable: true,
  },
  water_cooler: {
    label: "Water cooler",
    size: [0.4, 0.4],
    blocks: true,
    seats: [{ lx: 0, lz: 0.65, f: Math.PI, alx: 0, alz: 0.65, kind: "lounge", sit: false }],
    movable: true,
  },
  coffee_table: { label: "Coffee table", size: [1.0, 0.6], blocks: true, seats: [], movable: true },
  plant: { label: "Plant", size: [0.5, 0.5], blocks: true, seats: [], movable: true },
  bookshelf: { label: "Bookshelf", size: [1.6, 0.4], blocks: true, seats: [], movable: true },
  trophy_cabinet: { label: "Trophy cabinet", size: [2.4, 0.5], blocks: true, seats: [], movable: true },
  perf_screen: { label: "Performance screen", size: [3.0, 0.5], blocks: true, seats: [], movable: true },
  server_rack: { label: "Server rack", size: [0.7, 1.0], blocks: true, seats: [], movable: true },
  filing_cabinet: { label: "Filing cabinet", size: [0.6, 0.5], blocks: true, seats: [], movable: true },
  whiteboard: { label: "Whiteboard", size: [1.8, 0.35], blocks: true, seats: [], movable: true },
  packing_table: { label: "Packing station", size: [1.8, 0.9], blocks: true, seats: [], movable: true },
  product_shelf: { label: "Product shelf", size: [1.8, 0.45], blocks: true, seats: [], movable: true },
  photo_set: { label: "Photo/video set", size: [2.6, 1.6], blocks: true, seats: [], movable: true },
  rug: { label: "Rug", size: [3.0, 2.0], blocks: false, seats: [], movable: true },
  tv_screen: { label: "Display screen", size: [2.0, 0.3], blocks: true, seats: [], movable: true },
  photo_frames: { label: "Photo frames", size: [1.2, 0.35], blocks: true, seats: [], movable: true },
  floor_lamp: { label: "Floor lamp", size: [0.4, 0.4], blocks: true, seats: [], movable: true },
  pendant_light: { label: "Pendant light", size: [0.5, 0.5], blocks: false, seats: [], movable: true },
  fridge: { label: "Fridge", size: [0.7, 0.7], blocks: true, seats: [], movable: true },
  vending_machine: {
    label: "Vending machine",
    size: [1.0, 0.8],
    blocks: true,
    seats: [{ lx: 0, lz: 0.85, f: Math.PI, alx: 0, alz: 0.85, kind: "lounge", sit: false }],
    movable: true,
  },
  standee: { label: "Company standee", size: [0.7, 0.3], blocks: true, seats: [], movable: true },
  coffee_bar: {
    label: "Coffee bar",
    size: [4.0, 0.8],
    blocks: true,
    seats: [-1.3, 0, 1.3].map((lx) => ({ lx, lz: 0.85, f: Math.PI, alx: lx, alz: 0.85, kind: "lounge" as const, sit: false })),
    movable: true,
  },
  snack_shelf: { label: "Snack wall", size: [1.8, 0.45], blocks: true, seats: [{ lx: 0, lz: 0.75, f: Math.PI, alx: 0, alz: 0.75, kind: "lounge", sit: false }], movable: true },
  court: { label: "Half-court floor", size: [8.2, 10.8], blocks: false, seats: [], movable: true },
  hoop: {
    label: "Basketball hoop",
    size: [1.2, 0.4],
    blocks: true,
    seats: [
      { lx: -0.9, lz: 2.6, f: Math.PI, alx: -0.9, alz: 2.6, kind: "play", sit: false },
      { lx: 1.1, lz: 3.6, f: Math.PI, alx: 1.1, alz: 3.6, kind: "play", sit: false },
    ],
    movable: true,
  },
  ping_pong: {
    label: "Ping-pong table",
    size: [1.5, 2.7],
    blocks: true,
    seats: [
      { lx: 0, lz: 1.85, f: Math.PI, alx: 0, alz: 1.85, kind: "play", sit: false },
      { lx: 0, lz: -1.85, f: 0, alx: 0, alz: -1.85, kind: "play", sit: false },
    ],
    movable: true,
  },
  foosball: {
    label: "Foosball table",
    size: [1.4, 0.75],
    blocks: true,
    seats: [
      { lx: 0, lz: 0.85, f: Math.PI, alx: 0, alz: 0.85, kind: "play", sit: false },
      { lx: 0, lz: -0.85, f: 0, alx: 0, alz: -0.85, kind: "play", sit: false },
    ],
    movable: true,
  },
  arcade: { label: "Arcade cabinet", size: [0.8, 0.8], blocks: true, seats: [{ lx: 0, lz: 0.8, f: Math.PI, alx: 0, alz: 0.8, kind: "play", sit: false }], movable: true },
  bean_bag: { label: "Bean bag", size: [0.9, 0.9], blocks: true, seats: [{ lx: 0, lz: 0.05, f: 0, alx: 0, alz: 0.85, kind: "lounge", sit: true }], movable: true },
  bike: { label: "Bicycle", size: [1.7, 0.5], blocks: true, seats: [], movable: true },
  hammock: { label: "Hammock", size: [2.6, 0.9], blocks: true, seats: [{ lx: 0, lz: 0, f: 0, alx: 0, alz: 0.85, kind: "lounge", sit: true }], movable: true },
  nap_pod: { label: "Nap pod", size: [1.6, 1.3], blocks: true, seats: [{ lx: 0, lz: 0.1, f: 0, alx: 0, alz: 1.05, kind: "lounge", sit: true }], movable: true },
  toilet_stall: { label: "Toilet cubicle", size: [1.0, 1.1], blocks: true, seats: [{ lx: 0, lz: 0, f: 0, alx: 0, alz: 0.9, kind: "lounge", sit: true }], movable: true },
  urinal: { label: "Urinal", size: [0.45, 0.35], blocks: true, seats: [{ lx: 0, lz: 0.5, f: Math.PI, alx: 0, alz: 0.5, kind: "lounge", sit: false }], movable: true },
  vanity: { label: "Washbasin & mirror", size: [1.3, 0.5], blocks: true, seats: [{ lx: 0, lz: 0.62, f: Math.PI, alx: 0, alz: 0.62, kind: "lounge", sit: false }], movable: true },
  wc_sign: { label: "Restroom sign", size: [0.5, 0.06], blocks: false, seats: [], movable: true },
  prayer_mat: { label: "Prayer mat (sejadah)", size: [0.7, 1.15], blocks: false, seats: [], movable: true },
  qibla_sign: { label: "Qibla sign", size: [0.6, 0.06], blocks: false, seats: [], movable: true },
  shoe_rack: { label: "Shoe rack", size: [1.0, 0.35], blocks: true, seats: [], movable: true },
  quran_stand: { label: "Quran shelf", size: [0.8, 0.35], blocks: true, seats: [], movable: true },
  pantry_counter: { label: "Pantry counter & microwave", size: [1.8, 0.6], blocks: true, seats: [{ lx: 0.35, lz: 0.75, f: Math.PI, alx: 0.35, alz: 0.75, kind: "lounge", sit: false }], movable: true },
  eotm_frame: { label: "Employee of the month", size: [1.1, 0.08], blocks: false, seats: [], movable: true },
  umbrella_stand: { label: "Umbrella stand", size: [0.4, 0.4], blocks: true, seats: [], movable: true },
  bench: {
    label: "Garden bench",
    size: [1.8, 0.6],
    blocks: true,
    seats: [
      { lx: -0.45, lz: 0.05, f: 0, alx: -0.45, alz: 0.75, kind: "lounge", sit: true },
      { lx: 0.45, lz: 0.05, f: 0, alx: 0.45, alz: 0.75, kind: "lounge", sit: true },
    ],
    movable: true,
  },
  phone_booth: { label: "Phone booth", size: [1.2, 1.2], blocks: true, seats: [], movable: true },
  planter_divider: { label: "Planter divider", size: [2.4, 0.45], blocks: true, seats: [], movable: true },
  printer: { label: "Printer", size: [0.8, 0.6], blocks: true, seats: [], movable: true },
  parcel_stack: { label: "Parcels for pickup", size: [0.9, 0.7], blocks: true, seats: [], movable: true },
  standing_table: { label: "Huddle table", size: [1.2, 0.7], blocks: true, seats: [], movable: true },
  ring_light: { label: "Ring light", size: [0.6, 0.6], blocks: true, seats: [], movable: true },
  camera_tripod: { label: "Camera", size: [0.6, 0.6], blocks: true, seats: [], movable: true },
  wall_art: { label: "Wall art", size: [1.4, 0.1], blocks: false, seats: [], movable: true },
  material_wall: { label: "Material samples", size: [2.4, 0.35], blocks: true, seats: [], movable: true },
  robot_arm: { label: "Robot arm", size: [0.9, 0.7], blocks: true, seats: [], movable: true },
  printer_3d: { label: "3D printer", size: [0.7, 0.7], blocks: true, seats: [], movable: true },
  sneaker_wall: { label: "Sneaker wall", size: [3.8, 0.5], blocks: true, seats: [], movable: true },
  jersey_frame: { label: "Framed team jersey", size: [1.1, 0.12], blocks: false, seats: [], movable: true },
  showcase_cabinet: { label: "Showcase cabinet", size: [3.4, 0.6], blocks: true, seats: [], movable: true },
  ceo_cabinet: { label: "Display cabinet", size: [3.4, 0.6], blocks: true, seats: [], movable: true },
  court_rug: { label: "Court-floor rug", size: [5, 3.6], blocks: false, seats: [], movable: true },
  conveyor: { label: "Conveyor belt", size: [10, 0.9], blocks: true, seats: [], movable: true },
  pallet_rack: { label: "Pallet rack", size: [2.6, 1.0], blocks: true, seats: [], movable: true },
  delivery_van: { label: "Delivery van", size: [2.2, 5.2], blocks: true, seats: [], movable: true },
  roller_door: { label: "Loading-bay door", size: [3.2, 0.15], blocks: false, seats: [], movable: true },
  koi_pond: { label: "Koi pond", size: [6, 3.4], blocks: true, seats: [], movable: true },
  stage: { label: "Stage", size: [4, 2.6], blocks: true, seats: [], movable: true },
  tree: { label: "Courtyard tree", size: [1, 1], blocks: true, seats: [], movable: true },
  paving: { label: "Stone path", size: [2, 2], blocks: false, seats: [], movable: true },
  floor_lines: { label: "Floor safety lines", size: [4, 2], blocks: false, seats: [], movable: true },
  pallet: { label: "Pallet of cartons", size: [1.2, 1.0], blocks: true, seats: [], movable: true },
  ship_board: { label: "Dispatch board", size: [2.2, 0.1], blocks: false, seats: [], movable: true },
  lamp_post: { label: "Lamp post", size: [0.4, 0.4], blocks: true, seats: [], movable: true },
  green_wall: { label: "Green wall", size: [3, 0.25], blocks: false, seats: [], movable: true },
  palm: { label: "Palm tree", size: [1, 1], blocks: true, seats: [], movable: true },
  hanging_plant: { label: "Hanging plant", size: [0.5, 0.5], blocks: false, seats: [], movable: true },
  sales_tower: { label: "Sales tower", size: [1.3, 1.3], blocks: true, seats: [], movable: true },
  sky_deck: { label: "Sky deck", size: [9, 4], blocks: false, seats: [], movable: true },
  deck_stairs: { label: "Deck stairs", size: [1.8, 1.1], blocks: true, seats: [], movable: true },
  trophy_wall: { label: "Hall of Fame shelf", size: [2.2, 0.35], blocks: true, seats: [], movable: true },
  mini_hoop: { label: "Mini hoop", size: [0.9, 0.3], blocks: false, seats: [], movable: true },
  aquarium: { label: "Aquarium", size: [3.2, 0.6], blocks: true, seats: [], movable: true },
  neon_sign: { label: "Neon sign", size: [2.2, 0.1], blocks: false, seats: [], movable: true },
  bbq: { label: "BBQ grill", size: [1.2, 0.8], blocks: true, seats: [{ lx: 0, lz: -0.85, f: 0, alx: 0, alz: -0.85, kind: "lounge", sit: false }], movable: true },
};

export function sizeOf(item: FurnitureItem): [number, number] {
  return item.size ?? CATALOG[item.type].size;
}

export function localToWorld(item: { x: number; z: number; rot: number }, lx: number, lz: number) {
  const c = Math.cos(item.rot);
  const s = Math.sin(item.rot);
  return { x: item.x + lx * c + lz * s, z: item.z - lx * s + lz * c };
}

export function seatsFor(item: FurnitureItem): Seat[] {
  const entry = CATALOG[item.type];
  return entry.seats.map((s, i) => {
    const p = localToWorld(item, s.lx, s.lz);
    const a = localToWorld(item, s.alx, s.alz);
    return {
      id: entry.seats.length === 1 ? item.id : `${item.id}:${i}`,
      kind: s.kind,
      roomId: item.roomId,
      x: p.x,
      z: p.z,
      facing: s.f + item.rot,
      ax: a.x,
      az: a.z,
      furnitureId: item.id,
      sit: s.sit,
    };
  });
}

/** True when world point (px, pz) lies inside the item's footprint grown by `pad`. */
export function insideFootprint(item: FurnitureItem, px: number, pz: number, pad = 0) {
  const [w, d] = sizeOf(item);
  const dx = px - item.x;
  const dz = pz - item.z;
  const c = Math.cos(item.rot);
  const s = Math.sin(item.rot);
  // inverse rotation
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= w / 2 + pad && Math.abs(lz) <= d / 2 + pad;
}
