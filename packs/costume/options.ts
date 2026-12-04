import type { OptionCtx } from "../../core/pack";
import type { Part, RawOption } from "../../core/types";
import { CURRENCY } from "./catalogue";
import { itemFor } from "./reading";
import { generic, items, type Way } from "./ways";

// Every price comes from ctx.price(key). This file never fetches.

/** Price key an app fills with a shop listing found for one part (from the sourcing server). */
export const listingKey = (partId: string): string => `listing:${partId}`;
export const LISTING_OPTION = "buy:listing";

/** The ways to get a part: its named item's, or its category's plain ways. */
export function waysFor(part: Pick<Part, "category" | "label">): Way[] {
  const item = itemFor(part);
  return item ? items[item]!.ways : (generic[part.category] ?? []);
}

export const optionId = (w: Way): string => `${w.tier}:${w.id}`;

export function options(part: Part, ctx: OptionCtx): RawOption[] {
  const out: RawOption[] = waysFor(part).map((w): RawOption => {
    if (w.tier !== "buy") return { id: optionId(w), kind: "recipe", tier: w.tier, skill: w.skill, materials: w.materials! };
    const price = ctx.price(w.ready!);
    return price ? { id: optionId(w), kind: "purchase", tier: "buy", skill: 1, cost: price.cents, price } : { id: optionId(w), kind: "purchase", tier: "buy", skill: 1, cost: null };
  });
  // A listing in another currency is not comparable with the catalogue's, so it is not offered.
  const listing = ctx.price(listingKey(part.id));
  if (listing && listing.currency === CURRENCY) out.push({ id: LISTING_OPTION, kind: "purchase", tier: "buy", skill: 1, cost: listing.cents, price: listing });
  return out;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Words for one option of a part, for an app to show: what to do and the steps. */
export function describeOption(part: Pick<Part, "category" | "label">, id: string): { label: string; steps: string[] } {
  if (id === LISTING_OPTION) return { label: `Buy the listing found for the ${lower(part.label)}`, steps: [`order the ${lower(part.label)} from the listing and try it on`] };
  if (id.startsWith("own:")) return { label: `Use your own ${lower(part.label)}`, steps: [`find your ${lower(part.label)} and try it on`] };
  const way = waysFor(part).find((w) => optionId(w) === id);
  if (!way) return { label: id, steps: [] };
  const fill = (s: string) => s.replace(/\{label\}/g, lower(part.label));
  return { label: fill(way.label), steps: way.steps.map(fill) };
}
