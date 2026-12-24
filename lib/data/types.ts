// Core domain types for OfficeVerse. These mirror the Supabase schema in
// supabase/migrations/0001_init.sql (snake_case there, camelCase here).

export type ID = string;

export type EmployeeStatus =
  | "available"
  | "working"
  | "waiting_data"
  | "waiting_approval"
  | "in_meeting"
  | "task_completed"
  | "error";

export const STATUS_META: Record<EmployeeStatus, { label: string; color: string }> = {
  available: { label: "Available", color: "#22c55e" },
  working: { label: "Working", color: "#3b82f6" },
  waiting_data: { label: "Waiting for Data", color: "#f59e0b" },
  waiting_approval: { label: "Waiting for Approval", color: "#a855f7" },
  in_meeting: { label: "In Meeting", color: "#06b6d4" },
  task_completed: { label: "Task Completed", color: "#10b981" },
  error: { label: "Error / Needs Attention", color: "#ef4444" },
};

export interface Company {
  id: ID;
  name: string;
  description: string;
  color: string;
  logoUrl?: string | null;
  active: boolean;
  createdAt: string;
}

export interface Department {
  id: ID;
  /** null = shared service department serving every company */
  companyId: ID | null;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
}

export type Gender = "female" | "male" | "unspecified";
export type HairStyle = "short" | "long" | "bun" | "bob" | "buzz" | "hijab" | "ponytail" | "curly" | "spiky" | "undercut" | "wavy" | "sidepart" | "braids";
export type HijabStyle = "classic" | "shawl" | "bawal";
export type Accessory = "watch" | "earrings" | "cap" | "tumbler";
export type Outfit = "shirt" | "blazer" | "polo" | "kurung" | "hoodie" | "dress";

export interface Appearance {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  pants: string;
  shoes: string;
  glasses?: boolean;
  outfit?: Outfit;
  /** how the hijab is worn (when hairStyle is "hijab") */
  hijabStyle?: HijabStyle;
  /** iris colour (otherwise picked per person) */
  eyeColor?: string;
  /** small personal touches */
  accessories?: Accessory[];
}

export interface AIConfig {
  provider: "anthropic" | "openai" | "none";
  model: string;
  temperature: number;
  maxTokensPerTask: number;
}

export type Permission =
  | "orders:read"
  | "ads:read"
  | "inventory:read"
  | "customers:read"
  | "listings:read"
  | "suppliers:read"
  | "finance:read"
  | "reports:write"
  | "files:read"
  | "projects:read"
  | "audit:read"
  | "integrations:read"
  | "drafts:write";

export interface Employee {
  id: ID;
  name: string;
  gender: Gender;
  appearance: Appearance;
  departmentId: ID;
  companyId: ID | null;
  title: string;
  personality: string;
  responsibilities: string[];
  workstationId: ID | null;
  workingHours: { start: string; end: string; days: number[] };
  ai: AIConfig;
  permissions: Permission[];
  reportingSchedule: string;
  status: EmployeeStatus;
  active: boolean;
  createdAt: string;
}

export type TaskStatus =
  | "queued"
  | "validating"
  | "running"
  | "waiting_data"
  | "waiting_approval"
  | "completed"
  | "failed"
  | "cancelled";

export interface Task {
  id: ID;
  employeeId: ID;
  companyId: ID | null;
  title: string;
  instructions: string;
  status: TaskStatus;
  priority: "low" | "normal" | "high";
  source: "ceo" | "meeting" | "schedule";
  meetingId?: ID | null;
  result?: string | null;
  /** names of files the CEO attached when assigning the task */
  fileNames?: string[];
  /** AI token usage for the run */
  usage?: AIUsage | null;
  /** model that executed the task */
  model?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AIUsage {
  input: number;
  output: number;
}

export type ApprovalKind = "payment" | "ad_campaign" | "product_update" | "customer_message" | "record_deletion" | "other";

/** A sensitive action an AI employee prepared; nothing happens until the CEO decides. */
export interface Approval {
  id: ID;
  taskId: ID | null;
  employeeId: ID;
  kind: ApprovalKind;
  summary: string;
  draft: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt?: string | null;
}

export interface ChatMessage {
  id: ID;
  employeeId: ID;
  role: "ceo" | "employee";
  content: string;
  usage?: AIUsage | null;
  model?: string | null;
  createdAt: string;
}

export interface MeetingItem {
  id: ID;
  kind: "note" | "decision" | "action";
  text: string;
  assigneeId?: ID | null;
  taskId?: ID | null;
  createdAt: string;
}

export interface Meeting {
  id: ID;
  topic: string;
  attendeeIds: ID[];
  status: "scheduled" | "in_progress" | "ended";
  scheduledFor?: string | null;
  startedAt?: string | null;
  endedAt?: string | null;
  items: MeetingItem[];
  summary?: string | null;
  createdAt: string;
}

export type NotificationPriority = "critical" | "important" | "info";

export interface AppNotification {
  id: ID;
  priority: NotificationPriority;
  title: string;
  body: string;
  employeeId?: ID | null;
  companyId?: ID | null;
  /** true when generated from demo/sample data */
  demo: boolean;
  read: boolean;
  createdAt: string;
}

export interface ActivityEntry {
  id: ID;
  employeeId: ID | null;
  text: string;
  at: string;
}

export interface AuditEntry {
  id: ID;
  actor: string;
  action: string;
  entity: string;
  entityId: ID | null;
  detail?: string;
  at: string;
}

export type LightingMode = "day" | "evening" | "night" | "auto";
export type WallMode = "full" | "cutaway" | "hidden";
export type UITheme = "light" | "dark" | "auto";

export interface OfficeSettings {
  lighting: LightingMode;
  walls: WallMode;
  wallColor: string;
  accentColor: string;
  floorWood: string;
  photoFrames: (string | null)[];
  /** default furniture the owner took out (e.g. CEO-office extras); never put back automatically */
  removedFurniture?: string[];
  /** new owners' getting-started card: hidden by the owner, and steps done outside the office (e.g. an invite sent) */
  gettingStarted?: { hidden?: boolean; invited?: boolean; demoAutoOff?: boolean; launched?: boolean };
  ceoName: string;
  ceoAppearance: Appearance;
  demoMode: boolean;
  quietHours: { enabled: boolean; start: string; end: string };
  briefingTime: string;
  showNameTags: boolean;
  ambientLife: boolean;
  /** one-time data updates already applied to this office */
  appliedMigrations?: string[];
  /** bigger heads, shorter legs (default on) */
  chibi?: boolean;
  /** festive outfits on Hari Raya, CNY and Deepavali (default on) */
  festiveOutfits?: boolean;
  /** unit cost (RM) per product name, for estimated profit */
  productCosts?: Record<string, number>;
  /** cost per listing variation (item key → Stock-in SKUs + fixed extra) */
  costRecipes?: import("./costs").CostRecipes;
  /** ad spend keyed in by hand (any channel) */
  adSpend?: import("./ads").AdEntry[];
  /** soft sounds for new orders / target reached (off by default) */
  sounds?: boolean;
  /** staff wave when the CEO opens the office (default on) */
  welcomeWave?: boolean;
  /** office pet (default: a cat) */
  pet?: { kind: "cat" | "dog" | "rabbit" | "none"; name?: string };
  /** festive colours and an ornament on the interface while decorations are up (default on) */
  seasonalUI?: boolean;
  /** "Hey Office" wake word: listen while the office is open */
  wakeWord?: boolean;
  /** what the CEO has done in OfficeVerse (for achievements) */
  ceoStats?: import("../office/achievements.ts").CeoStats;
  /** unlocked achievement ids */
  achievements?: string[];
  /** share cards show counts and % only, no RM amounts */
  shareCardPrivate?: boolean;
  /** one-tap office look (colours, floors, lawn, neon) */
  officeStyle?: import("../office/styles.ts").OfficeStyle;
  /** rooms glow red / amber / green with their live status (default on) */
  roomGlow?: boolean;
  /** milestone trophies on the Hall of Fame shelf */
  trophies?: import("../office/trophies").Trophy[];
  /** picture-in-picture event camera (default on) */
  eventCam?: boolean;
  /** failed tasks the CEO already looked at and cleared from the Needs you list */
  clearedFailedTasks?: string[];
  /** daily stand-up in the boardroom (default on) and when (HH:MM, Malaysia time) */
  standup?: boolean;
  standupTime?: string;
  /** staff walk over to tell you about urgent things (default on) */
  staffVisits?: boolean;
  /** Artides Home projects & quotations */
  artides?: import("./business").Artides;
  /** Amare Localization translation jobs */
  amare?: import("./business").Amare;
  /** Prices screen: target margin %, count ads per unit, price endings */
  pricing?: { targetMargin: number; includeAds: boolean; rounding: import("./pricing").Rounding };
  /** Farid (Order Processing Executive) arranges drop-off for new paid orders automatically */
  autoArrange?: { enabled: boolean; start: string; end: string };
  /** reviewer track record: deliberate test mistakes caught, and mistakes the CEO reported as missed */
  qaStats?: Record<string, { planted: number; caught: number; missed: number; jobs: number }>;
  /** staff birthdays ("MM-DD") and join dates (YYYY-MM-DD), by employee id — kept here so no database change is needed */
  staffDates?: Record<string, { birthday?: string; joinedOn?: string }>;
  /** staff profile photos by employee id: small square JPEG data URLs (~10 KB each) */
  staffPhotos?: Record<string, string>;
  /** office weather: live for a place (default Kuala Lumpur) or off */
  weather?: { mode?: "live" | "off"; lat?: number; lon?: number; place?: string };
  /** monthly sales goal in RM (dashboard target ring) */
  salesTarget?: number;
  /** first-run setup wizard finished (missing on offices made before the wizard = finished) */
  setupDone?: boolean;
  /** the owner's businesses, from the setup wizard; the AI staff use it to know what the shop sells */
  profile?: import("./setup.ts").BusinessProfile;
  /** OfficeVerse language: English, Bahasa Melayu or Chinese (staff reply in it too) */
  language?: "en" | "ms" | "zh";
  /** 3D graphics quality (auto = by device) */
  graphics?: import("../office/quality.ts").Quality;
  /** staff wear their team's uniform (WGS polo, Marketing hoodie, Finance shirt & tie, Amare smart casual, Artides apron) */
  uniforms?: boolean;
  /** Marketing Studio: facts about the shop the AI may use (warranty, delivery, install help…) */
  shopNotes?: string;
  /** Marketing Studio: saved campaign plans by event id */
  campaignPlans?: Record<string, { plan: string; at: string }>;
  /** stock-in records, SKU prices and suppliers (monthly supplier invoices) */
  inventory?: import("./inventory.ts").Inventory;
  /** stock counts per product (pack names come from here too) */
  stock?: import("./stock.ts").StockItem[];
  /** Farid's daily packing-list email with the merged airway bills */
  packingEmail?: import("../integrations/packing-format.ts").PackingSettings;
  /** floor-plan version the saved furniture belongs to (see LAYOUT_VERSION) */
  layoutVersion?: number;
  /** the CEO's saved start view: look-at point, camera offset, and zoom relative to "fit the office" (so it suits any screen) */
  startView?: { t: [number, number]; o: [number, number, number]; z: number } | null;
  /** UI panels theme; "auto" follows the office lighting */
  uiTheme: UITheme;
  /** floating activity bubbles above employees */
  showBubbles: boolean;
  /** optional company logo (data URL) shown at reception */
  logoUrl: string | null;
}

// ---------- Office layout ----------

export type FurnitureType =
  | "workstation"
  | "exec_desk"
  | "meeting_table"
  | "sofa"
  | "armchair"
  | "coffee_table"
  | "plant"
  | "bookshelf"
  | "trophy_cabinet"
  | "perf_screen"
  | "reception_desk"
  | "server_rack"
  | "filing_cabinet"
  | "whiteboard"
  | "kitchen_counter"
  | "water_cooler"
  | "round_table"
  | "packing_table"
  | "product_shelf"
  | "photo_set"
  | "visitor_chair"
  | "rug"
  | "tv_screen"
  | "photo_frames"
  | "floor_lamp"
  | "pendant_light"
  | "fridge"
  | "vending_machine"
  | "standee"
  | "coffee_bar"
  | "snack_shelf"
  | "court"
  | "hoop"
  | "ping_pong"
  | "foosball"
  | "arcade"
  | "bean_bag"
  | "bike"
  | "hammock"
  | "nap_pod"
  | "toilet_stall"
  | "urinal"
  | "vanity"
  | "wc_sign"
  | "prayer_mat"
  | "qibla_sign"
  | "shoe_rack"
  | "quran_stand"
  | "pantry_counter"
  | "eotm_frame"
  | "umbrella_stand"
  | "bench"
  | "bbq"
  | "phone_booth"
  | "planter_divider"
  | "printer"
  | "parcel_stack"
  | "standing_table"
  | "ring_light"
  | "camera_tripod"
  | "wall_art"
  | "material_wall"
  | "robot_arm"
  | "printer_3d"
  | "sneaker_wall"
  | "jersey_frame"
  | "showcase_cabinet"
  | "ceo_cabinet"
  | "court_rug"
  | "mini_hoop"
  | "aquarium"
  | "neon_sign"
  | "conveyor"
  | "pallet_rack"
  | "delivery_van"
  | "roller_door"
  | "koi_pond"
  | "stage"
  | "tree"
  | "paving"
  | "floor_lines"
  | "pallet"
  | "ship_board"
  | "lamp_post"
  | "green_wall"
  | "palm"
  | "hanging_plant"
  | "sales_tower"
  | "sky_deck"
  | "deck_stairs"
  | "trophy_wall";

export interface FurnitureItem {
  id: ID;
  type: FurnitureType;
  roomId: ID;
  x: number;
  z: number;
  /** rotation around Y in radians; the item's "front" faces (sin r, cos r) */
  rot: number;
  /** optional size override [width, depth] */
  size?: [number, number];
  color?: string;
  /** optional text (e.g. the quote on the CEO's trophy cabinet) */
  label?: string;
  locked?: boolean;
}

export interface Room {
  id: ID;
  name: string;
  departmentId?: ID | null;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  floor: "wood" | "carpet" | "tile" | "dark" | "grass";
  floorColor?: string;
}

export interface WallLine {
  a: [number, number];
  b: [number, number];
  kind: "exterior" | "interior" | "glass" | "fence";
}

export interface Door {
  id: ID;
  x: number;
  z: number;
  /** axis the wall runs along */
  axis: "x" | "z";
  width: number;
  /** open archway (no panels) */
  open?: boolean;
}

export interface Seat {
  id: ID;
  kind: "workstation" | "meeting" | "lounge" | "visitor" | "ceo" | "play";
  roomId: ID;
  x: number;
  z: number;
  facing: number;
  /** walkable point from which the agent glides into the seat */
  ax: number;
  az: number;
  furnitureId: ID;
  sit: boolean;
}

export interface OfficeLayout {
  width: number;
  depth: number;
  rooms: Room[];
  walls: WallLine[];
  doors: Door[];
  furniture: FurnitureItem[];
}
