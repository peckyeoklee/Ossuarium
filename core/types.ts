// Skeleton Key data shapes. Money is integer cents everywhere in core. No time dimension.

export type Skill = 1 | 2 | 3 | 4 | 5;
export type PriceKind = "live" | "seeded" | "replayed";

export type Primitive = "box" | "cylinder" | "cone" | "sphere" | "wedge" | "pyramid" | "cutout";
export type Anchor = "top" | "bottom" | "left" | "right" | "front" | "back";
export type Axis = "x" | "y" | "z";

/** A shape prior in relative units (the model scales the whole tree to the target height). null = no solid. */
export interface Shape {
  /** w, h, d: the bounding box. */
  w: number;
  h: number;
  d: number;
  /** default "box". */
  kind?: Primitive;
  /** cylinder, cone, wedge, pyramid orientation; default "y" (points up). */
  axis?: Axis;
  /** cutout only: silhouette in 0..1 of w×h, extruded by d. */
  outline?: [number, number][];
  /** which face of the parent it attaches to; default "top". */
  anchor?: Anchor;
  /** position on that face, -1..1 per in-plane axis; default centred. */
  at?: [number, number];
  /** copies on left/right/front/back anchors alternate to opposite faces (two wings, two arms). */
  mirror?: boolean;
}
export type Shapes = Record<string, Shape | null>;

export interface Part {
  id: string;
  category: string;
  label: string;
  confidence: number; // 0..1
  parent: string | null;
  copies: number;
  /** undefined = use the pack's prior for the category; null = no solid (glue, finish). */
  shape?: Shape | null;
  needsConfirm: boolean;
}

export interface Price {
  cents: number;
  currency: string;
  source: string;
  url: string;
  capturedAt: string;
  kind: PriceKind;
}

export interface MaterialNeed {
  material: string;
  qty: number; // in the recipe's unit, for one copy of the part
}

/** What a pack returns from options(). A recipe lists material ids; the engine fills qty and cost. */
export interface RawOption {
  id: string;
  kind: "purchase" | "recipe" | "free";
  tier: string;
  skill: Skill;
  cost?: number | null;
  price?: Price;
  covers?: string[];
  materials?: string[];
}

/** cost is integer cents for ONE copy of the part (null = unpriced). */
export interface Option {
  id: string;
  partId: string;
  kind: "purchase" | "recipe" | "free";
  tier: string;
  skill: Skill;
  cost: number | null;
  price?: Price;
  covers?: string[];
  materials?: MaterialNeed[];
}

export interface Excluded {
  option: Option;
  reason: string;
}

export interface Settings {
  skill: Skill;
  heightMm: number;
  budget?: number; // integer cents; 0 = free options only; absent = unbounded
  maxMakes?: number; // absent = unlimited
  own?: string[]; // declared part ids
}

export interface Solid {
  partId: string;
  copy: number;
  center: [number, number, number]; // mm
  size: [number, number, number]; // mm
  /** copied from the shape; absent = "box". center and size stay the bounding box. */
  kind?: Primitive;
  axis?: Axis;
  outline?: [number, number][];
}
export interface Model {
  solids: Solid[];
  heightMm: number;
  mmPerUnit: number;
}

export interface Recipe {
  name: string;
  unit: string;
  per: "area" | "volume";
  /** multiplies the solid's mm² (area) or mm³ (volume) into `unit`. */
  factor: number;
  /** one purchasable pack holds this much `unit`. */
  packSize: number;
}

export type PartResult =
  | { partId: string; status: "chosen"; option: Option; excluded: Excluded[]; coveredBy?: string }
  | { partId: string; status: "blocked"; lowestSkillNeeded: Skill; excluded: Excluded[] }
  | { partId: string; status: "unpriced"; excluded: Excluded[] }
  | { partId: string; status: "notFree"; gapCents: number; excluded: Excluded[] }
  | { partId: string; status: "needsConfirm" };

export interface ShoppingLine {
  key: string;
  label: string;
  qty: number;
  cents: number;
  partIds: string[];
  price: Price;
}
export interface Link {
  label: string;
  url: string;
}

/** How the user gets a part: free→own, purchase→buy, recipe→make; blocked, unpriced or notFree→missing. */
export type GetHow = "own" | "buy" | "make" | "missing";

/** One line of the manual's "In the box" list. */
export interface BoxLine {
  partId: string;
  label: string;
  copies: number;
  how: GetHow;
  /** for all copies; null = no price found. */
  cents: number | null;
  optionId?: string;
  /** e.g. the option tier, or why the part is missing. */
  note?: string;
}

export interface ManualStep {
  /** 1-based. */
  n: number;
  /** parts added in this step (siblings with the same parent, category and how are grouped). */
  partIds: string[];
  /** parent part id; null for the root step. */
  onto: string | null;
  title: string;
  text: string;
  tips: string[];
  how: GetHow;
  scene: {
    /** everything built so far, including this step's parts; [] if the model is unavailable. */
    solids: Solid[];
    /** partIds drawn as "new" in this step. */
    highlight: string[];
    /** mm offset applied to highlighted solids (parent centre to child centre direction). */
    explode: [number, number, number];
  };
}

/** Instruct's output: a flat-pack manual. */
export interface Manual {
  title: string;
  /** one line per included part, in step order. */
  inTheBox: BoxLine[];
  /** shared materials and purchases, each counted once (Assemble's shopping list). */
  materials: ShoppingLine[];
  steps: ManualStep[];
}

export interface Plan {
  parts: PartResult[];
  shopping: ShoppingLine[];
  totalCents: number;
  unpriced: number;
  sharedSavings: number;
  overage?: number;
  gap?: number;
  ranked?: string[];
  links: Link[];
  model: Model | "model unavailable";
  readerLabel?: "replayed";
  manual: Manual;
  verdict: string;
}

export interface Objective {
  unit: string;
  format(value: number): string;
  /** negative when a is better than b. */
  compare(a: number, b: number): number;
}

export const CONFIRM_BELOW = 0.6;

export function formatDollars(cents: number): string {
  const abs = Math.abs(cents);
  return `${cents < 0 ? "-" : ""}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export const isSkill = (n: unknown): n is Skill => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;

export function assertCents(value: unknown, field: string): asserts value is number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new RangeError(`${field}: ${String(value)} is not a non-negative integer number of cents`);
  }
}

export function assertPart(p: Part): void {
  const f = (name: string) => `part "${p.id}" ${name}`;
  if (typeof p.confidence !== "number" || !(p.confidence >= 0 && p.confidence <= 1)) {
    throw new RangeError(`${f("confidence")}: ${String(p.confidence)} is not between 0 and 1`);
  }
  if (!Number.isInteger(p.copies) || p.copies < 1) throw new RangeError(`${f("copies")}: ${String(p.copies)} is not a whole number from 1`);
}

export function assertSettings(s: Settings): void {
  if (!isSkill(s.skill)) throw new RangeError(`settings.skill: ${String(s.skill)} is not 1 to 5`);
  if (!(typeof s.heightMm === "number" && s.heightMm > 0 && Number.isFinite(s.heightMm))) {
    throw new RangeError(`settings.heightMm: ${String(s.heightMm)} is not a positive number`);
  }
  if (s.budget !== undefined) assertCents(s.budget, "settings.budget");
  if (s.maxMakes !== undefined && (!Number.isInteger(s.maxMakes) || s.maxMakes < 0)) {
    throw new RangeError(`settings.maxMakes: ${String(s.maxMakes)} is not a whole number from 0`);
  }
}

export function assertPrice(p: Price, field: string): void {
  assertCents(p.cents, `${field}.cents`);
  for (const k of ["currency", "source", "url", "capturedAt"] as const) {
    if (typeof p[k] !== "string" || p[k].trim() === "") throw new RangeError(`${field}.${k}: missing (a price needs source and date)`);
  }
  if (!["live", "seeded", "replayed"].includes(p.kind)) throw new RangeError(`${field}.kind: ${String(p.kind)} is not live, seeded or replayed`);
}
