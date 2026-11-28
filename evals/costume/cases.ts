import type { Case, ExpectedPart } from "./types";

// Answer keys for evals/costume/photos. Written by Claude from looking at each photo, following LABELLING.md.
// Not yet reviewed by a person: set `reviewed: true` per case once checked.
// Revision 2 (after the first dev run): added real items the first keys left out, all as optional: a ribbon tie
// (witch-mortar), lipstick (witch-pink-skirt), a belt (steampunk-goggles), a jabot and a pendant (steampunk-woods),
// keys and a wrist cuff (steampunk-fair). No required part or expected parent/side was changed.
// Revision 3 (after the model comparison): accepted two fair alternatives the keys did not allow: goggles worn on the
// head may be headwear (steampunk-fair), and a satchel whose strap crosses the corset may hang from it (steampunk-woods).

type Opts = Partial<Pick<ExpectedPart, "categoryAlt" | "parentAlt" | "sideAlt" | "copies" | "optional">>;
const p = (key: string, category: string, label: string, parent: string | null, side: string, o: Opts = {}): ExpectedPart => ({
  key, category, label, parent, side, ...o,
});
const opt = { optional: true } as const;
const claude = { labelledBy: "claude", reviewed: false } as const;

export const cases: Case[] = [
  {
    id: "witch-stairs", split: "dev", view: "front", ...claude,
    notes: "Two paper 'Boo' bags on the stairs are decorations, not props.",
    parts: [
      p("dress", "top", "Long black dress", null, "front"),
      p("cape", "outer", "Black cape", "dress", "back"),
      p("hat", "headwear", "Pointed witch hat", "dress", "top"),
      p("leggings", "bottom", "Black leggings", "dress", "bottom", opt),
      p("sandals", "footwear", "Black sandals", "dress", "bottom", { ...opt, parentAlt: ["leggings"] }),
    ],
  },
  {
    id: "witch-mortar", split: "dev", view: "front", ...claude,
    notes: "The skeleton-gloved arm on the right belongs to someone else. The paddle stands in for a broom.",
    parts: [
      p("robe", "top", "Black witch robe", null, "front"),
      p("undershirt", "top", "Green long-sleeve top", "robe", "front", opt),
      p("cloak", "outer", "Red-lined black cloak", "robe", "back"),
      p("hat", "headwear", "Black witch hat", "robe", "top", { parentAlt: ["hair"] }),
      p("hair", "hair", "Long dark hair", "robe", "top", opt),
      p("leggings", "bottom", "Black leggings", "robe", "bottom"),
      p("shoes", "footwear", "Black trainers", "leggings", "bottom", { ...opt, parentAlt: ["robe"] }),
      p("mortar", "prop", "Cardboard mortar", "robe", "front", { sideAlt: ["bottom", "left", "right"] }),
      p("paddle", "prop", "Paddle used as a broom", "robe", "left", { ...opt, sideAlt: ["right", "front"] }),
      p("tie", "accessory", "Red ribbon tie", "robe", "top", { ...opt, parentAlt: ["cloak"], sideAlt: ["front"] }),
    ],
  },
  {
    id: "witch-pink-skirt", split: "dev", view: "front", ...claude,
    parts: [
      p("top", "top", "Black top", null, "front"),
      p("cape", "outer", "Black velvet hooded cape", "top", "back"),
      p("hat", "headwear", "Feathered witch hat", "top", "top", { parentAlt: ["hair"] }),
      p("hair", "hair", "Auburn hair", "top", "top", opt),
      p("skirt", "bottom", "Pink and black tattered skirt", "top", "bottom"),
      p("boots", "footwear", "Black lace-up boots", "skirt", "bottom", { parentAlt: ["top"] }),
      p("glasses", "accessory", "Glasses", "top", "top", opt),
      p("lipstick", "makeup", "Dark lipstick", "top", "top", opt),
    ],
  },
  {
    id: "steampunk-goggles", split: "dev", view: "front", ...claude,
    parts: [
      p("blouse", "top", "Off-shoulder cream blouse", null, "front"),
      p("corset", "top", "Black corset", "blouse", "front"),
      p("hat", "headwear", "Black top hat", "blouse", "top", { parentAlt: ["hair"] }),
      p("goggles", "accessory", "Brass goggles", "hat", "front", { parentAlt: ["blouse"], sideAlt: ["top"] }),
      p("glasses", "accessory", "Round dark glasses", "blouse", "top"),
      p("choker", "accessory", "Leather choker", "blouse", "top"),
      p("chain", "accessory", "Gear chain with tassel", "blouse", "front", { ...opt, sideAlt: ["left", "right", "top"] }),
      p("pouch", "accessory", "Leather belt pouch", "blouse", "front", { parentAlt: ["corset", "skirt"], sideAlt: ["bottom"] }),
      p("skirt", "bottom", "Black skirt", "blouse", "bottom", opt),
      p("hair", "hair", "Brown hair", "blouse", "top", opt),
      p("belt", "accessory", "Leather belt", "blouse", "front", { ...opt, parentAlt: ["corset", "skirt"], sideAlt: ["bottom"] }),
    ],
  },
  {
    id: "steampunk-woods", split: "dev", view: "front", ...claude,
    parts: [
      p("blouse", "top", "Cream blouse with jabot", null, "front"),
      p("corset", "top", "Brown corset", "blouse", "front"),
      p("hat", "headwear", "Brown top hat with feather", "blouse", "top", { parentAlt: ["hair"] }),
      p("goggles", "accessory", "Goggles on the hat", "hat", "front", { ...opt, sideAlt: ["top"] }),
      p("skirt", "bottom", "Brown bustle skirt", "blouse", "bottom"),
      p("bloomers", "bottom", "White bloomers", "skirt", "bottom", { ...opt, parentAlt: ["blouse"] }),
      p("boots", "footwear", "Black boots", "skirt", "bottom", { parentAlt: ["blouse", "bloomers"] }),
      p("satchel", "accessory", "Leather satchel", "blouse", "right", { sideAlt: ["front"], categoryAlt: ["prop"], parentAlt: ["corset"] }),
      p("cane", "prop", "Walking cane", "blouse", "left"),
      p("gun", "prop", "Steampunk gun", "blouse", "right", { sideAlt: ["front"] }),
      p("gloves", "accessory", "Lace gloves", "blouse", "left", { ...opt, sideAlt: ["right", "front"] }),
      p("hair", "hair", "Dark pinned-up hair", "blouse", "top", opt),
      p("jabot", "accessory", "Ruffled jabot", "blouse", "top", { ...opt, sideAlt: ["front"] }),
      p("necklace", "accessory", "Pendant necklace", "blouse", "top", { ...opt, sideAlt: ["front"] }),
    ],
  },
  {
    id: "steampunk-fair", split: "dev", view: "front", ...claude,
    notes: "The candy floss is a snack, not a prop.",
    parts: [
      p("blouse", "top", "Cream ruffled blouse", null, "front"),
      p("corset", "top", "Striped corset", "blouse", "front"),
      p("skirt", "bottom", "Brown bustle skirt", "blouse", "bottom"),
      p("petticoat", "bottom", "White tulle petticoat", "skirt", "bottom", { parentAlt: ["blouse"], sideAlt: ["front"] }),
      p("boots", "footwear", "Brown lace-up boots", "skirt", "bottom", { parentAlt: ["blouse", "petticoat"] }),
      p("goggles", "accessory", "Goggles", "blouse", "top", { parentAlt: ["hair"], sideAlt: ["front"], categoryAlt: ["headwear"] }),
      p("hair", "hair", "Red hair", "blouse", "top", opt),
      p("bag", "accessory", "Black shoulder bag", "blouse", "front", { sideAlt: ["left", "right"], categoryAlt: ["prop"] }),
      p("belt", "accessory", "Belt with keys and pocket watch", "blouse", "front", { parentAlt: ["corset", "skirt"], sideAlt: ["bottom"] }),
      p("necklace", "accessory", "Necklace", "blouse", "top", opt),
      p("floss", "prop", "Candy floss", "blouse", "right", opt),
      p("keys", "accessory", "Hanging keys and pendant", "belt", "front", { ...opt, parentAlt: ["blouse", "corset", "skirt"], sideAlt: ["bottom"] }),
      p("cuff", "accessory", "Wrist cuff", "blouse", "front", { ...opt, sideAlt: ["left", "right"] }),
    ],
  },
  {
    id: "vampire-pirate-hat", split: "dev", view: "front", ...claude,
    notes: "A ghostly Victorian lady. The leaflet in her hands is not part of the costume.",
    parts: [
      p("dress", "top", "Tattered white dress", null, "front"),
      p("wig", "hair", "Curly red wig", "dress", "top"),
      p("hat", "headwear", "Grey hat with black veil", "wig", "top", { parentAlt: ["dress"] }),
      p("makeup", "makeup", "Pale face makeup", "dress", "top", { parentAlt: ["wig"] }),
      p("necklace", "accessory", "Blue bead necklace", "dress", "top", { sideAlt: ["front"] }),
      p("brooch", "accessory", "Cameo brooch", "dress", "front", { ...opt, sideAlt: ["top"] }),
      p("gloves", "accessory", "Blue fingerless gloves", "dress", "front", { sideAlt: ["left", "right"] }),
      p("shawl", "outer", "Black lace shawl", "dress", "back"),
      p("bag", "accessory", "Black shoulder bag", "dress", "front", { ...opt, sideAlt: ["left", "right"] }),
    ],
  },
  {
    id: "pirate-classroom", split: "dev", view: "front", ...claude,
    parts: [
      p("shirt", "top", "White shirt", null, "front"),
      p("wig", "hair", "Long black wig", "shirt", "top"),
      p("hat", "headwear", "Pirate hat", "wig", "top", { parentAlt: ["shirt"] }),
      p("patch", "accessory", "Eye patch", "shirt", "top", { parentAlt: ["wig", "hat"], sideAlt: ["front"] }),
      p("trousers", "bottom", "Black trousers", "shirt", "bottom"),
      p("boots", "footwear", "Black boots", "trousers", "bottom", { parentAlt: ["shirt"] }),
      p("necklace", "accessory", "Necklace", "shirt", "top", opt),
    ],
  },
  // Blind set: never run while tuning (spec task 8). Scored once, at the end.
  {
    id: "witch-bucket", split: "blind", view: "front", ...claude,
    parts: [
      p("dress", "top", "Black dress", null, "front"),
      p("jacket", "outer", "Black draped jacket", "dress", "back", { sideAlt: ["front"] }),
      p("hat", "headwear", "Witch hat with red ribbon", "dress", "top", { parentAlt: ["hair"] }),
      p("bucket", "prop", "Pumpkin treat bucket", "dress", "left", { categoryAlt: ["accessory"], sideAlt: ["right", "front"] }),
      p("hair", "hair", "Black hair", "dress", "top", opt),
      p("lace", "top", "Lace top", "dress", "front", opt),
    ],
  },
  {
    id: "steampunk-white-hat", split: "blind", view: "front", ...claude,
    parts: [
      p("blouse", "top", "White lace blouse", null, "front"),
      p("bolero", "outer", "Cream bolero jacket", "blouse", "back", { sideAlt: ["front"] }),
      p("corset", "top", "Lilac corset", "blouse", "front"),
      p("hat", "headwear", "Mini top hat with feathers", "blouse", "top", { parentAlt: ["hair"] }),
      p("glasses", "accessory", "Round green glasses", "blouse", "top"),
      p("makeup", "makeup", "Dark lipstick and eye makeup", "blouse", "top", opt),
      p("necklace", "accessory", "Pendant necklace", "blouse", "top", opt),
      p("choker", "accessory", "Choker", "blouse", "top", opt),
      p("earrings", "accessory", "Earrings", "blouse", "top", opt),
      p("hair", "hair", "Dark hair", "blouse", "top", opt),
    ],
  },
  {
    id: "steampunk-london", split: "blind", view: "front", viewAlt: ["side"], ...claude,
    parts: [
      p("blouse", "top", "Lace blouse", null, "front"),
      p("corset", "top", "Black corset", "blouse", "front"),
      p("jacket", "outer", "Black cropped jacket", "blouse", "back", { sideAlt: ["front"] }),
      p("skirt", "bottom", "Black bustle skirt", "blouse", "bottom"),
      p("hat", "headwear", "Grey top hat", "blouse", "top", { parentAlt: ["hair"] }),
      p("goggles", "accessory", "Goggles on the hat", "hat", "front", { ...opt, sideAlt: ["top"] }),
      p("belt", "accessory", "Belt with holster", "blouse", "front", { parentAlt: ["corset", "skirt"], sideAlt: ["bottom"] }),
      p("gun", "prop", "Brass ray gun", "blouse", "right", { sideAlt: ["front"] }),
      p("hair", "hair", "Red hair", "blouse", "top", opt),
    ],
  },
  {
    id: "vampire-street", split: "blind", view: "front", ...claude,
    parts: [
      p("shirt", "top", "Ragged burgundy shirt", null, "front"),
      p("jabot", "accessory", "Lace jabot", "shirt", "top", { sideAlt: ["front"] }),
      p("jacket", "outer", "Black embroidered jacket", "shirt", "back", { sideAlt: ["front"] }),
      p("cape", "outer", "Blue-grey lace cape", "shirt", "back"),
      p("trousers", "bottom", "Paisley trousers", "shirt", "bottom"),
      p("shoes", "footwear", "Black shoes", "trousers", "bottom", { parentAlt: ["shirt"] }),
      p("hat", "headwear", "Grey top hat", "shirt", "top", { parentAlt: ["hair"] }),
      p("glasses", "accessory", "Round sunglasses", "shirt", "top"),
      p("makeup", "makeup", "Pale makeup with scars and fangs", "shirt", "top"),
      p("hair", "hair", "Long blonde hair", "shirt", "top", opt),
      p("cuffs", "accessory", "Lace cuffs", "shirt", "front", { ...opt, sideAlt: ["left", "right"] }),
    ],
  },
  {
    id: "pirate-segway", split: "blind", view: "front", ...claude,
    notes: "The Segway is dressed as a boat; the doll and race numbers are decorations on it.",
    parts: [
      p("shirt", "top", "White pirate shirt", null, "front"),
      p("coat", "outer", "Brown long coat", "shirt", "back", { sideAlt: ["front"] }),
      p("bandana", "headwear", "Red bandana", "shirt", "top"),
      p("patch", "accessory", "Eye patch", "shirt", "top", { parentAlt: ["bandana"], sideAlt: ["front"] }),
      p("earrings", "accessory", "Earrings", "shirt", "top", opt),
      p("trousers", "bottom", "Black trousers", "shirt", "bottom"),
      p("boots", "footwear", "Black boots", "trousers", "bottom", { parentAlt: ["shirt"] }),
      p("wheel", "prop", "Ship's wheel", "shirt", "front"),
      p("parrot", "prop", "Toy parrot", "wheel", "top", { parentAlt: ["shirt"], sideAlt: ["front"] }),
      p("segway", "prop", "Segway dressed as a boat", "shirt", "bottom", { ...opt, sideAlt: ["front"] }),
    ],
  },
];
