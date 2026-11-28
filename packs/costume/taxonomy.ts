import type { Category as PackCategory } from "../../core/pack";
import type { Category, Side, Tier, View } from "./types";

export const views: readonly View[] = ["front", "back", "side"];
export const sides: readonly Side[] = ["top", "bottom", "front", "back", "left", "right"];

export const tiers: Record<Tier, { label: string }> = {
  buy: { label: "Buy it" },
  own: { label: "Use yours" },
  modify: { label: "Change one" },
  build: { label: "Make it" },
};

/** Requirement 1: nine categories; `makeup` and `prop` allow `build`, `footwear` never does. */
export const taxonomy: PackCategory<Tier>[] = [
  { id: "top", label: "Top", tiers: ["buy", "own", "modify"], hints: ["shirt, blouse or tunic worn on the torso"] },
  { id: "hair", label: "Hair", tiers: ["buy", "own", "modify"], hints: ["a wig or the hair style"], defaults: { side: "top" } },
  {
    id: "headwear",
    label: "Headwear",
    tiers: ["buy", "own", "modify", "build"],
    hints: ["hats, hoods, horns, crowns"],
    defaults: { side: "top" },
  },
  { id: "makeup", label: "Makeup", tiers: ["buy", "build"], hints: ["face or skin paint, scars, fake blood"], defaults: { side: "top" } },
  {
    id: "outer",
    label: "Outer layer",
    tiers: ["buy", "own", "modify", "build"],
    hints: ["capes, cloaks, coats worn over the top"],
    defaults: { side: "back", layer: 1 },
  },
  { id: "bottom", label: "Bottom", tiers: ["buy", "own", "modify"], hints: ["skirts, trousers"], defaults: { side: "bottom" } },
  { id: "footwear", label: "Footwear", tiers: ["buy", "own", "modify"], hints: ["boots or shoes, one pair"], defaults: { side: "bottom" } },
  { id: "accessory", label: "Accessory", tiers: ["buy", "own", "build"], hints: ["things worn or carried: lanterns, belts, bags"], defaults: { side: "right" } },
  { id: "prop", label: "Prop", tiers: ["buy", "build"], hints: ["held props: brooms, staffs, wands"], defaults: { side: "left" } },
];

export const categoryIds: readonly Category[] = taxonomy.map((c) => c.id as Category);
