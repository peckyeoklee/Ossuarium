// The smallest complete pack: a foam yard gravestone. Laws checked in apps/site/src/site.test.ts.
import { definePack } from "../../core/pack";
import { formatDollars, type Part, type Price, type RawOption, type Skill } from "../../core/types";

const seeded = (cents: number, slug: string): Price => ({
  cents, currency: "USD", source: "Skeleton Key seeded demo catalogue", kind: "seeded",
  url: `https://example.com/seeded/gravestone/${slug}`, capturedAt: "2026-12-04",
});
const prices = { "foam-sheet": seeded(1299, "foam"), "resin-skull": seeded(699, "skull") };
const part = (id: string, label: string, confidence: number, parent: string | null): Part =>
  ({ id, category: id, label, confidence, parent, copies: 1, needsConfirm: confidence < 0.6 });
const arch: [number, number][] =
  [[0, 0], [1, 0], [1, 0.72], [0.88, 0.92], [0.66, 1], [0.34, 1], [0.12, 0.92], [0, 0.72]];
const make = (id: string, skill: Skill): RawOption =>
  ({ id: `${id}-make`, kind: "recipe", tier: "cut from foam", skill, materials: ["foam-sheet"] });
const brick: RawOption = { id: "brick", kind: "free", tier: "a brick you have", skill: 1 };
const resin: RawOption = { id: "skull-buy", kind: "purchase", tier: "resin", skill: 1, cost: null };

export default definePack({
  id: "gravestone",
  name: "Yard gravestone",
  categories: {
    plinth: { label: "Plinth", kinds: ["recipe", "free"] },
    stone: { label: "Headstone", kinds: ["recipe"] },
    skull: { label: "Skull", kinds: ["purchase", "recipe"] },
  },
  shapes: {
    plinth: { w: 8, h: 1.5, d: 4 },
    stone: { w: 6, h: 9, d: 1.5, kind: "cutout", outline: arch },
    skull: { w: 2, h: 2, d: 2, kind: "sphere" },
  },
  skillScale: {
    1: { label: "First project", example: "glue two boards" },
    2: { label: "Can use a craft knife", example: "cut foam on a line" },
    3: { label: "Can carve foam", example: "round off an edge" },
    4: { label: "Can sculpt", example: "carve a face" },
    5: { label: "Prop maker", example: "sculpt a skull" },
  },
  recipes: {
    "foam-sheet": { name: "Foam sheet", unit: "m2", per: "area", factor: 1e-6, packSize: 0.5 },
  },
  options(p, ctx) {
    if (p.category === "plinth") return [make(p.id, 2), brick];
    if (p.category === "stone") return [make(p.id, 3)];
    const skull = ctx.price("resin-skull"); // injected by the app: a pack never fetches
    return [skull ? { ...resin, cost: skull.cents, price: skull } : resin, make(p.id, 5)];
  },
  verdict: (plan) => `Gravestone: ${formatDollars(plan.totalCents)}`,
  samples: [{
    id: "gravestone", name: "Gravestone with skull", picture: "gravestone", prices,
    reading: [part("plinth", "Plinth", 0.9, null), part("stone", "Headstone", 0.95, "plinth"),
      part("skull", "Skull", 0.5, "stone")], // the skull is below 0.6: the user confirms it
  }],
});
