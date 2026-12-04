import { items } from "./ways";

/**
 * What a vision reader is told about costume pictures, on top of the engine's own prompt (categories, box priors and
 * the JSON shape). An app passes it to the engine's prompt builder; the pack never calls a model.
 */
export const readingInstructions = `
Read the costume worn by the main person in this photo. Ignore other people, the background, signs and decorations.
List each separate costume item someone would buy, own, change or make. Do not list body parts, natural skin or everyday
items that are not part of the look (a phone, a ticket, a drink, a plain bag strap) unless the costume clearly uses them.

How to build the tree:
- The root is the main torso garment: a shirt, blouse, top, dress or robe (a dress or robe counts as "top"). Its parent is null.
- A second torso layer worn over the root, such as a corset, waistcoat or bodice, is also "top", with the root as parent.
- Coats, jackets, boleros, capes, cloaks and shawls are "outer", with the root as parent.
- Skirts, trousers, leggings and petticoats are "bottom", with the root as parent. A petticoat under a skirt has the skirt as parent.
- Footwear has the bottom garment as parent (the root if no bottom is visible).
- A wig or clearly styled costume hair is "hair", on the root. Leave natural, unstyled hair out.
- Hats, bandanas, hoods and headpieces are "headwear", on the hair part if there is one, otherwise on the root.
- Face or body paint and costume makeup are "makeup", on the root.
- Worn extras (glasses, goggles, eye patches, necklaces, chokers, belts, pouches, gloves, jabots) are "accessory", on the part they sit on.
- Held or carried things (a broom, cane, prop gun, staff, lantern, bucket) and large props the person sits or stands in are "prop", on the root.
- A pair (boots, gloves, earrings) is one item with copies 1. Use copies above 1 only for separate repeated items.
- A hat is one item: do not list its brim separately (the pack adds the brim itself).
- Trims sewn onto a garment (a collar, a ruffle, a ribbon tie, buttons) belong to that garment: do not list them separately.

Confidence: use a value under 0.6 when you are unsure what the item is, whether it is part of the costume, or what it attaches to.
`.trim();

/** The words a read label must contain to use a named item's ways; anything else gets the category's plain ways. */
const NAMED: Record<string, string[][]> = {
  "pointed-hat": [["witch", "hat"], ["pointed", "hat"]],
  "tattered-cape": [["cape"], ["cloak"]],
  "grey-wig": [["grey", "wig"], ["gray", "wig"]],
  "buckled-boots": [["buckle", "boot"]],
  "jar-lantern": [["lantern"]],
  "gnarled-broom": [["broom"]],
  "ragged-skirt": [["ragged", "skirt"], ["tattered", "skirt"]],
  "black-blouse": [["black", "blouse"]],
  "green-face-paint": [["face", "paint"]],
};

/** The named item a part's label and category point to, or null for the category's plain ways. */
export function itemFor(part: { category: string; label: string }): string | null {
  const have = part.label.toLowerCase();
  const hit = Object.entries(NAMED).find(([key, alts]) => items[key]!.category === part.category && alts.some((words) => words.every((w) => have.includes(w))));
  return hit?.[0] ?? null;
}
