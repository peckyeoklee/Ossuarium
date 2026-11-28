import type { Listing } from "./types";

/**
 * Seeded material catalogue. Each entry is priced per pack (`packQty` units for `priceCents`).
 *
 * EVERY PRICE HERE IS A PLACEHOLDER (`placeholder: true`). None was captured from a shop, so the UI must
 * say "placeholder price" and the demo must not ship until sourcing-mcp task 3 replaces them with hand-captured
 * entries (shop, URL, capture date, currency) per steering/evidence.md.
 */
export interface Material {
  id: string;
  name: string;
  unit: string;
  packQty: number;
  priceCents: number;
  deliveryDays: number;
  listing: Listing;
}

/** The currency every catalogue price is in. Live prices in another currency are shown but not used to cost a plan. */
export const CURRENCY = "USD";

const placeholder = (search: string): Listing => ({
  kind: "seeded",
  source: "placeholder, not captured",
  url: `search:${search}`,
  currency: CURRENCY,
  capturedAt: "",
  placeholder: true,
});

const m = (id: string, name: string, unit: string, packQty: number, priceCents: number, deliveryDays: number): Material => ({
  id,
  name,
  unit,
  packQty,
  priceCents,
  deliveryDays,
  listing: placeholder(name),
});

const entries: Material[] = [
  // Ready-made items (buy tier).
  m("ready-black-blouse", "Black peasant blouse", "item", 1, 2400, 4),
  m("ready-grey-wig", "Long grey costume wig", "item", 1, 2200, 5),
  m("ready-pointed-hat", "Pointed felt witch hat", "item", 1, 1500, 4),
  m("ready-face-paint", "Face paint kit", "kit", 1, 1200, 3),
  m("ready-cape", "Hooded black cape", "item", 1, 3200, 5),
  m("ready-ragged-skirt", "Layered ragged skirt", "item", 1, 2800, 5),
  m("ready-buckled-boots", "Buckled ankle boots", "pair", 1, 4500, 8),
  m("ready-lantern", "Battery lantern prop", "item", 1, 1800, 4),
  m("ready-broom", "Twig broom prop", "item", 1, 1600, 4),
  // Thrifted bases (modify tier when you own nothing).
  m("thrift-blouse", "Second-hand blouse", "item", 1, 600, 1),
  m("thrift-skirt", "Second-hand long skirt", "item", 1, 700, 1),
  m("cheap-wig", "Basic long wig", "item", 1, 1000, 4),
  m("cheap-hat", "Plain party witch hat", "item", 1, 400, 2),
  m("cotton-sheet", "Flat cotton bed sheet", "item", 1, 900, 1),
  // Craft materials.
  m("fabric-dye", "Black fabric dye", "packet", 1, 450, 2),
  m("black-tea", "Black tea bags", "bag", 100, 400, 1),
  m("craft-foam", "Craft foam sheet, 2 mm", "sheet", 10, 1100, 3),
  m("felt-sheet", "Felt sheet", "sheet", 10, 800, 3),
  m("hot-glue", "Hot glue sticks", "stick", 30, 700, 2),
  m("hairspray", "Strong-hold hairspray", "can", 1, 500, 1),
  m("buckle", "Metal buckles", "buckle", 10, 600, 3),
  m("cape-fabric", "Black cotton fabric", "m", 1, 900, 3),
  m("thread", "Black thread", "spool", 1, 300, 2),
  m("mason-jar", "Glass jar", "jar", 4, 1000, 2),
  m("tea-light", "Battery tea lights", "light", 12, 800, 2),
  m("craft-wire", "Craft wire", "m", 10, 500, 2),
  m("acrylic-paint", "Acrylic paint set", "set", 1, 900, 2),
  m("dowel", "Wooden dowel, 1 m", "dowel", 1, 400, 2),
  m("raffia", "Natural raffia", "g", 100, 500, 3),
  m("cornstarch", "Cornstarch", "g", 450, 300, 1),
  m("food-colouring", "Food colouring set", "set", 1, 400, 1),
  m("face-cream", "Unscented face cream", "ml", 200, 600, 1),
  // Generic stand-ins for parts read from a photo that no specific recipe covers.
  m("ready-top", "Ready-made costume top", "item", 1, 2500, 5),
  m("ready-hair", "Costume wig", "item", 1, 2000, 5),
  m("ready-headwear", "Ready-made costume hat", "item", 1, 1800, 5),
  m("ready-makeup", "Costume makeup kit", "kit", 1, 1400, 4),
  m("ready-outer", "Ready-made costume coat or cape", "item", 1, 3500, 5),
  m("ready-bottom", "Ready-made costume skirt or trousers", "item", 1, 2800, 5),
  m("ready-footwear", "Costume boots or shoes", "pair", 1, 4000, 6),
  m("ready-accessory", "Ready-made costume accessory", "item", 1, 1200, 4),
  m("ready-prop", "Ready-made costume prop", "item", 1, 2000, 5),
  m("thrift-garment", "Second-hand garment to alter", "item", 1, 800, 1),
  m("thrift-small", "Second-hand item to alter", "item", 1, 500, 1),
  m("fabric-paint", "Fabric paint set", "set", 1, 1000, 2),
  m("trim", "Ribbon, lace and trim", "m", 5, 600, 2),
  m("cardboard", "Large cardboard sheets", "sheet", 5, 800, 2),
];

export const catalogue: ReadonlyMap<string, Material> = new Map(entries.map((e) => [e.id, e]));

/** Cost in cents of `qty` units: qty × price per unit, rounded up to a whole cent. */
export const lineCost = (material: Material, qty: number) => Math.ceil((qty * material.priceCents) / material.packQty);
