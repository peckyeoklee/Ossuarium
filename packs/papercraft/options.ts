import type { OptionCtx } from "../../core/pack";
import type { Part, RawOption, Recipe } from "../../core/types";
import type { HintedPart } from "./reading";
import { shapes } from "./shapes";
import { faithfulShape, netForPrimitive, SHAPE_NAME, skillFor } from "./taxonomy";
import type { PartTool, Shape, ShapeHint } from "./types";

// Every price comes from ctx.price(key). This file never fetches and never invents a price.

/** Card: sold by the sheet. Quantity = the part's box surface (mm²) x factor, in A4 sheets; the factor allows for tabs and offcuts. */
export const PRINTABLE_MM2 = 190 * 277;
export const recipes: Record<string, Recipe> = {
  card: { name: "A4 card (one sheet)", unit: "sheet", per: "area", factor: 4 / PRINTABLE_MM2, packSize: 1 },
};

/** A craft supply that can stand in for a part: glue it on instead of cutting and folding it. */
export const SUPPLIES: Partial<Record<PartTool, { key: string; tier: string }>> = {
  body: { key: "gift-box", tier: "small cardboard gift box" },
  head: { key: "foam-ball", tier: "craft foam ball" },
  stem: { key: "pipe-cleaners", tier: "pipe cleaners" },
  horn: { key: "foam-cones", tier: "craft foam cones" },
  ear: { key: "foam-cones", tier: "craft foam cones" },
  eye: { key: "googly-eyes", tier: "googly eyes" },
  arm: { key: "pipe-cleaners", tier: "pipe cleaners" },
  leg: { key: "pipe-cleaners", tier: "pipe cleaners" },
  wing: { key: "craft-feathers", tier: "craft feathers" },
  tail: { key: "pipe-cleaners", tier: "pipe cleaners" },
};

export const makeId = (shape: Shape) => (shape === "cutout" ? "flat" : `fold-${shape}`);
export const shapeOfMakeId = (id: string): Shape | null => (id === "flat" ? "cutout" : id.startsWith("fold-") ? (id.slice(5) as Shape) : null);

export function makeOption(category: string, hint: ShapeHint): RawOption {
  return makeOptionFor(faithfulShape(category, hint));
}

/** The card recipe that builds a part as one paper shape. */
export function makeOptionFor(shape: Shape): RawOption {
  return {
    id: makeId(shape),
    kind: "recipe",
    tier: shape === "cutout" ? "flat cut-out from card" : `fold a ${SHAPE_NAME[shape]} from card`,
    skill: skillFor(shape),
    materials: ["card"],
  };
}

export function options(part: Part, ctx: OptionCtx): RawOption[] {
  // a drawn part folds the way it was drawn; a part typed in by hand folds as its engine primitive (NET_FOR)
  const hint = (part as HintedPart).hint;
  const prior = part.shape !== undefined ? part.shape : shapes[part.category];
  const make = hint ? makeOption(part.category, hint) : makeOptionFor(netForPrimitive(part.category, prior?.kind));
  // a round body is closer to a foam ball than to a gift box
  const supply = part.category === "body" && hint === "round" ? SUPPLIES.head : SUPPLIES[part.category as PartTool];
  if (!supply) return [make];
  const price = ctx.price(supply.key);
  const buy: RawOption = price
    ? { id: `buy-${supply.key}`, kind: "purchase", tier: supply.tier, skill: 1, cost: price.cents, price }
    : { id: `buy-${supply.key}`, kind: "purchase", tier: supply.tier, skill: 1, cost: null };
  return [make, buy];
}
