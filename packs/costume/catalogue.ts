import type { Price, Recipe } from "../../core/types";

/**
 * The costume catalogue: ready-made items (bought whole) and craft materials (bought in packs, used by recipes).
 *
 * Seeded demo prices. They are illustrative placeholders written for the demo, not captured from a shop, the same
 * as the example pack's. Each carries a source, a URL and the date it was written, and the kind "seeded", so the app
 * labels it. A live listing from the sourcing server replaces a ready-made price for one part (see options.ts).
 * "raffia" is deliberately unpriced: it shows "no price found".
 */
export const CURRENCY = "USD";
export const SEEDED_SOURCE = "Ossuarium seeded demo catalogue (illustrative, not a shop price)";
export const SEEDED_DATE = "2026-12-03";

const seeded = (cents: number, id: string): Price => ({
  cents,
  currency: CURRENCY,
  source: SEEDED_SOURCE,
  url: `https://example.com/seeded/costume/${id}`,
  capturedAt: SEEDED_DATE,
  kind: "seeded",
});

/** Ready-made items: one price key each, bought whole. */
export const readyMade: Record<string, { name: string; cents: number }> = {
  "ready-black-blouse": { name: "Black peasant blouse", cents: 2400 },
  "ready-grey-wig": { name: "Long grey costume wig", cents: 2200 },
  "ready-pointed-hat": { name: "Pointed felt witch hat", cents: 1500 },
  "ready-face-paint": { name: "Face paint kit", cents: 1200 },
  "ready-cape": { name: "Hooded black cape", cents: 3200 },
  "ready-ragged-skirt": { name: "Layered ragged skirt", cents: 2800 },
  "ready-buckled-boots": { name: "Buckled ankle boots", cents: 4500 },
  "ready-lantern": { name: "Battery lantern prop", cents: 1800 },
  "ready-broom": { name: "Twig broom prop", cents: 1600 },
  "ready-top": { name: "Ready-made costume top", cents: 2500 },
  "ready-hair": { name: "Costume wig", cents: 2000 },
  "ready-headwear": { name: "Ready-made costume hat", cents: 1800 },
  "ready-makeup": { name: "Costume makeup kit", cents: 1400 },
  "ready-outer": { name: "Ready-made costume coat or cape", cents: 3500 },
  "ready-bottom": { name: "Ready-made costume skirt or trousers", cents: 2800 },
  "ready-footwear": { name: "Costume boots or shoes", cents: 4000 },
  "ready-accessory": { name: "Ready-made costume accessory", cents: 1200 },
  "ready-prop": { name: "Ready-made costume prop", cents: 2000 },
};

// Quantity factors multiply a part's box surface (mm²) into the material's unit.
// FIXED: an item used once per part whatever its size (a jar, a second-hand base garment, a set of paint).
// shortcut: two parts that both use the same FIXED item share one pack; true for buckles or paint, wrong for two
// second-hand tops. Rare in one costume, so it stays.
const FIXED = 1e-7;
const PER_SHEET = 1 / 70_000; // a 9 x 12 in craft sheet is about 0.07 m²

/** Craft materials: the engine's recipes. Price key = material id, price = one pack. */
export const materials: Record<string, Recipe & { cents?: number }> = {
  "thrift-top": { name: "Second-hand blouse or dress", unit: "item", per: "area", factor: FIXED, packSize: 1, cents: 600 },
  "thrift-bottom": { name: "Second-hand long skirt or trousers", unit: "item", per: "area", factor: FIXED, packSize: 1, cents: 700 },
  "cotton-sheet": { name: "Flat cotton bed sheet", unit: "item", per: "area", factor: FIXED, packSize: 1, cents: 900 },
  "cheap-wig": { name: "Basic long wig", unit: "item", per: "area", factor: FIXED, packSize: 1, cents: 1000 },
  "cheap-hat": { name: "Plain party hat", unit: "item", per: "area", factor: FIXED, packSize: 1, cents: 400 },
  "fabric-dye": { name: "Black fabric dye packet", unit: "packet", per: "area", factor: 5e-7, packSize: 1, cents: 450 },
  "black-tea": { name: "Black tea bags, 100", unit: "bag", per: "area", factor: 1e-5, packSize: 100, cents: 400 },
  "craft-foam": { name: "Craft foam sheets, 2 mm, 10", unit: "sheet", per: "area", factor: PER_SHEET, packSize: 10, cents: 1100 },
  "felt-sheet": { name: "Felt sheets, 10", unit: "sheet", per: "area", factor: PER_SHEET, packSize: 10, cents: 800 },
  "hot-glue": { name: "Hot glue sticks, 30", unit: "stick", per: "area", factor: 2e-5, packSize: 30, cents: 700 },
  hairspray: { name: "Strong-hold hairspray", unit: "can", per: "area", factor: FIXED, packSize: 1, cents: 500 },
  buckle: { name: "Metal buckles, 10", unit: "buckle", per: "area", factor: FIXED, packSize: 10, cents: 600 },
  "cape-fabric": { name: "Black cotton fabric, 150 cm wide, per metre", unit: "m", per: "area", factor: 1 / 1_500_000, packSize: 1, cents: 900 },
  thread: { name: "Black thread spool", unit: "spool", per: "area", factor: FIXED, packSize: 1, cents: 300 },
  trim: { name: "Ribbon, lace and trim, 5 m", unit: "m", per: "area", factor: 2e-6, packSize: 5, cents: 600 },
  "mason-jar": { name: "Glass jars, 4", unit: "jar", per: "area", factor: FIXED, packSize: 4, cents: 1000 },
  "tea-light": { name: "Battery tea lights, 12", unit: "light", per: "area", factor: FIXED, packSize: 12, cents: 800 },
  "craft-wire": { name: "Craft wire, 10 m", unit: "m", per: "area", factor: FIXED, packSize: 10, cents: 500 },
  "acrylic-paint": { name: "Acrylic paint set", unit: "set", per: "area", factor: FIXED, packSize: 1, cents: 900 },
  dowel: { name: "Wooden dowel, 1 m", unit: "dowel", per: "area", factor: FIXED, packSize: 1, cents: 400 },
  raffia: { name: "Natural raffia, 100 g", unit: "g", per: "area", factor: FIXED, packSize: 100 },
  cornstarch: { name: "Cornstarch, 450 g", unit: "g", per: "area", factor: FIXED, packSize: 450, cents: 300 },
  "food-colouring": { name: "Food colouring set", unit: "set", per: "area", factor: FIXED, packSize: 1, cents: 400 },
  "face-cream": { name: "Unscented face cream, 200 ml", unit: "ml", per: "area", factor: FIXED, packSize: 200, cents: 600 },
  cardboard: { name: "Large cardboard sheets, 5", unit: "sheet", per: "area", factor: 2e-6, packSize: 5, cents: 800 },
};

/** The engine's recipes table (no prices in it). */
export const recipes: Record<string, Recipe> = Object.fromEntries(
  Object.entries(materials).map(([id, { name, unit, per, factor, packSize }]) => [id, { name, unit, per, factor, packSize }]),
);

/** Every seeded price, by key: ready-made items and material packs. Unpriced materials are left out. */
export const prices: Record<string, Price> = {
  ...Object.fromEntries(Object.entries(readyMade).map(([id, r]) => [id, seeded(r.cents, id)])),
  ...Object.fromEntries(Object.entries(materials).flatMap(([id, m]) => (m.cents === undefined ? [] : [[id, seeded(m.cents, id)]]))),
};

/** Plain name of a price key, for the app's lists. */
export const nameOf = (key: string): string => readyMade[key]?.name ?? materials[key]?.name ?? key;
