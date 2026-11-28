import type { Plan } from "../../core/types";

export type Tier = "buy" | "own" | "modify" | "build";

export type Category = "hair" | "headwear" | "top" | "outer" | "bottom" | "footwear" | "accessory" | "prop" | "makeup";

export type View = "front" | "back" | "side";
export type Side = "top" | "bottom" | "front" | "back" | "left" | "right";

/** What the wearer already has for this part (Requirement 4). */
export type Owned = "no" | "as-is" | "needs-changes";

export interface CostumeAttrs {
  /** Recipe key in `recipes.ts`, such as "pointed-hat". */
  item: string;
  owned: Owned;
  /** The way the wearer asked for, such as "build" for "I'd rather make the hat". Ignored when no option of that tier is possible. */
  want?: Tier;
  /** Live shop listings that look like this part, closest first; the first one prices the `buy` option. */
  found?: Found[];
}

/** One live listing from the sourcing MCP server: a real product, its shop, price and when it was captured. */
export interface Found {
  title: string;
  store: string;
  url: string;
  imageUrl: string | null;
  /** Minor units of `currency`. */
  amount: number;
  currency: string;
  capturedAt: string;
  /** 0–1 from the visual check, or null when it did not run. */
  score: number | null;
  why: string | null;
}

export interface CostumeSettings {
  /** Whole days from today until the event. */
  daysLeft: number;
  /** Hands-on hours the wearer can give each day. */
  hoursPerDay: number;
}

/** One material line on an option, priced from the catalogue. */
export interface MaterialLine {
  materialId: string;
  name: string;
  qty: number;
  unit: string;
  /** Cost of this line in cents: qty × the price per unit, rounded up. */
  cost: number;
  listing: Listing;
}

export interface Listing {
  kind: "seeded" | "search" | "live";
  source: string;
  url: string;
  currency: string;
  capturedAt: string;
  /** True while the price is a stand-in that nobody has captured from a real shop yet. */
  placeholder: boolean;
}

export interface Payload {
  materials: MaterialLine[];
  /** Longest delivery time among the materials, in days. */
  deliveryDays: number;
}

export type CostumePlan = Plan<Tier, CostumeAttrs, Payload>;
