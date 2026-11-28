import { recipes } from "./recipes";
import type { CostumeAttrs } from "./types";

/**
 * What the AI reader is told about costume pictures. The eval's answer keys follow the same conventions
 * (evals/costume/LABELLING.md), so a change here must be made there too.
 */
export const readingInstructions = `
Read the costume worn by the main person in this photo. Ignore other people, the background, signs and decorations.
List each separate costume item someone would buy, own, change or make. Do not list body parts, natural skin or everyday
items that are not part of the look (a phone, a ticket, a drink, a plain bag strap) unless the costume clearly uses them.

How to build the tree:
- The root is the main torso garment: a shirt, blouse, top, dress or robe (a dress or robe counts as "top"). Its parent is null and its side is "front".
- A second torso layer worn over the root, such as a corset, waistcoat or bodice, is also "top", with the root as parent and side "front".
- Coats, jackets, boleros, capes, cloaks and shawls are "outer", with the root as parent and side "back".
- Skirts, trousers, leggings and petticoats are "bottom", with the root as parent and side "bottom". A petticoat under a skirt has the skirt as parent.
- Footwear has the bottom garment as parent (the root if no bottom is visible) and side "bottom".
- A wig or clearly styled costume hair is "hair", on the root, side "top". Leave natural, unstyled hair out.
- Hats, bandanas, hoods and headpieces are "headwear", on the hair part if there is one, otherwise on the root, side "top".
- Face or body paint and costume makeup are "makeup", on the root, side "top".
- Worn extras (glasses, goggles, eye patches, necklaces, chokers, belts, pouches, gloves, jabots) are "accessory". Give each the part it sits on as parent: goggles on a hat sit on the hat with side "front"; glasses, eye patches, necklaces and chokers sit on the root with side "top"; belts and pouches sit on the root with side "front".
- Held or carried things (a broom, cane, prop gun, staff, lantern, bucket) are "prop", on the root, with side "left" or "right" for where they appear in the image.
- Large costume props the person sits in, rides or stands in (a cardboard boat, a witch's mortar, a dressed-up scooter) are also "prop", on the root, with side "bottom". List them even though they are not held.
- A pair (boots, gloves, earrings) is one item with copies 1. Use copies above 1 only for separate repeated items.
- Trims sewn onto a garment (a collar, a ruffle, a ribbon tie, buttons) belong to that garment: do not list them separately.
  List an item separately only if it could be bought, owned or made on its own (a detachable jabot, a necklace, a belt).

Confidence: give each part 0 to 1. Use a value under 0.6 when you are unsure what the item is, whether it is part of the
costume, or what it attaches to. Set viewConfidence the same way. The view is "front" unless the person mainly shows their back or side.
`;

/** The words a read label must contain to use a specific recipe; anything else gets the category's plain ways. */
const SPECIFIC: Record<string, string[]> = {
  "pointed-hat": ["witch", "hat"],
  "tattered-cape": ["cape"],
  "grey-wig": ["grey", "wig"],
  "buckled-boots": ["buckle", "boots"],
  "jar-lantern": ["lantern"],
  "gnarled-broom": ["broom"],
  "ragged-skirt": ["ragged", "skirt"],
};

export function attrsFromReading({ category, label }: { category: string; label: string }): CostumeAttrs {
  const have = label.toLowerCase();
  const item = Object.entries(SPECIFIC).find(([key, need]) => recipes[key]!.category === category && need.every((w) => have.includes(w)));
  return { item: item?.[0] ?? "", owned: "no" };
}
