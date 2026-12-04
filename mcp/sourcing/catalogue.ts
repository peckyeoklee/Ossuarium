/**
 * Seeded catalogue: entries written by a person, never fetched by code. Each has amount, currency, source, URL,
 * pack size, unit and the date it was written.
 *
 * shortcut: these entries are the costume pack's illustrative demo prices (source says so), not copies of a real
 * shop page. Replace them with hand-captured entries (shop, product URL, capture date) before calling them shop prices.
 */
export interface SeededEntry {
  /** words that must all appear in the query for this entry to match */
  match: string[];
  title: string;
  source: string;
  url: string;
  cents: number;
  currency: string;
  packSize: number;
  unit: string;
  capturedAt: string;
}

const DEMO = "Ossuarium seeded demo catalogue (illustrative, not a shop price)";
const e = (match: string[], title: string, slug: string, cents: number, unit = "piece", packSize = 1): SeededEntry => ({
  match,
  title,
  source: DEMO,
  url: `https://example.com/seeded/costume/${slug}`,
  cents,
  currency: "USD",
  packSize,
  unit,
  capturedAt: "2026-12-03",
});

export const catalogue: SeededEntry[] = [
  e(["witch", "hat"], "Pointed felt witch hat", "ready-pointed-hat", 1500),
  e(["top", "hat"], "Ready-made costume hat", "ready-headwear", 1800),
  e(["cape"], "Hooded black cape", "ready-cape", 3200),
  e(["wig"], "Costume wig", "ready-hair", 2000),
  e(["boots"], "Costume boots or shoes", "ready-footwear", 4000),
  e(["broom"], "Twig broom prop", "ready-broom", 1600),
  e(["lantern"], "Battery lantern prop", "ready-lantern", 1800),
  e(["felt"], "Felt sheets, 10", "felt-sheet", 800, "sheet", 10),
  e(["craft", "foam"], "Craft foam sheets, 2 mm, 10", "craft-foam", 1100, "sheet", 10),
  e(["hot", "glue"], "Hot glue sticks, 30", "hot-glue", 700, "piece", 30),
  e(["fabric", "dye"], "Black fabric dye packet", "fabric-dye", 450),
];

const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** Seeded entries whose match words all appear in the query (plural "s" ignored). */
export function seededFor(query: string): SeededEntry[] {
  const have = new Set(words(query).map((w) => w.replace(/s$/, "")));
  return catalogue.filter((x) => x.match.every((w) => have.has(w.replace(/s$/, ""))));
}
