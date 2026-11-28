import type { Fixture } from "../../core/pack";
import type { DissectedPart, Region } from "../../core/types";
import { seen } from "../../core/vision";
import type { CostumeAttrs, CostumeSettings, Owned, Side } from "./types";

const DEFAULT_SIDE: Record<string, Side> = {
  top: "front",
  hair: "top",
  headwear: "top",
  makeup: "top",
  outer: "back",
  bottom: "bottom",
  footwear: "bottom",
  accessory: "right",
  prop: "left",
};

/** Regions are fractions of the reference picture: x, y, w, h from its top-left corner. */
function part(
  id: string,
  category: string,
  label: string,
  item: string,
  region: Omit<Region, "turn">,
  parent: string | null,
  confidence: number,
  owned: Owned = "no",
): DissectedPart<CostumeAttrs> {
  return {
    id,
    category,
    label,
    confidence,
    attrs: { item, owned },
    place: {
      region: { ...region, turn: 0 },
      parent: seen(parent, 0.9),
      side: seen(DEFAULT_SIDE[category]!, 0.9),
      layer: category === "outer" ? 1 : 0,
      copies: seen({ n: 1, mirror: false }, 0.9),
      twin: null,
    },
  };
}

/** An original character, hand-dissected for the demo. Every price behind it is a placeholder (see catalogue.ts). */
export const lanternWitch: Fixture<CostumeAttrs, CostumeSettings> = {
  id: "lantern-witch",
  title: "Lantern witch",
  seeded: true,
  frame: { view: seen("front", 0.95) },
  parts: [
    part("blouse", "top", "Black blouse", "black-blouse", { x: 0.36, y: 0.27, w: 0.28, h: 0.2 }, null, 0.92, "as-is"),
    part("wig", "hair", "Grey wig", "grey-wig", { x: 0.38, y: 0.1, w: 0.24, h: 0.2 }, "blouse", 0.85),
    part("hat", "headwear", "Pointed hat", "pointed-hat", { x: 0.33, y: 0.0, w: 0.34, h: 0.14 }, "wig", 0.95),
    part("face-paint", "makeup", "Green face paint", "green-face-paint", { x: 0.44, y: 0.13, w: 0.12, h: 0.09 }, "blouse", 0.7),
    part("cape", "outer", "Tattered cape", "tattered-cape", { x: 0.26, y: 0.22, w: 0.48, h: 0.55 }, "blouse", 0.88),
    part("skirt", "bottom", "Ragged skirt", "ragged-skirt", { x: 0.32, y: 0.46, w: 0.36, h: 0.36 }, "blouse", 0.9),
    part("boots", "footwear", "Buckled boots", "buckled-boots", { x: 0.37, y: 0.84, w: 0.26, h: 0.14 }, "skirt", 0.8, "needs-changes"),
    part("lantern", "accessory", "Jar lantern", "jar-lantern", { x: 0.68, y: 0.42, w: 0.12, h: 0.14 }, "blouse", 0.75),
    part("broom", "prop", "Gnarled broom", "gnarled-broom", { x: 0.12, y: 0.2, w: 0.14, h: 0.75 }, "blouse", 0.55),
  ],
  settings: { daysLeft: 6, hoursPerDay: 2 },
  minutes: 6 * 2 * 60,
  skill: 3,
  budget: 15000,
};

export const fixtures = [lanternWitch];
