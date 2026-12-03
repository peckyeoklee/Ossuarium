// A tiny pack for rule tests: options come from a table keyed by part id.
import { definePack, type PackInput } from "../../pack";
import type { Part, Plan, Price, RawOption, Recipe } from "../../types";

export const price = (cents: number, over: Partial<Price> = {}): Price => ({
  cents, currency: "USD", source: "test shop", url: "https://example.com/x", capturedAt: "2026-12-02", kind: "seeded", ...over,
});
export const buy = (id: string, cents: number | null, skill: 1 | 2 | 3 | 4 | 5 = 1): RawOption =>
  cents === null ? { id, kind: "purchase", tier: "t", skill, cost: null } : { id, kind: "purchase", tier: "t", skill, cost: cents, price: price(cents) };
export const free = (id: string, skill: 1 | 2 | 3 | 4 | 5 = 1): RawOption => ({ id, kind: "free", tier: "t", skill });
export const make = (id: string, skill: 1 | 2 | 3 | 4 | 5 = 1, materials = ["wood"]): RawOption => ({ id, kind: "recipe", tier: "t", skill, materials });

export const part = (id: string, parent: string | null = null, confidence = 1, copies = 1): Part => ({
  id, category: "thing", label: id, confidence, parent, copies, needsConfirm: confidence < 0.6,
});

export const WOOD: Recipe = { name: "Wood", unit: "u", per: "volume", factor: 1, packSize: 1e9 };
export const woodPrice = price(1000);

export function mini(table: Record<string, RawOption[]>, extra: Partial<PackInput> = {}) {
  const parts = Object.keys(table).map((id, i) => part(id, i === 0 ? null : Object.keys(table)[0]!));
  return definePack({
    id: "mini",
    name: "Mini",
    categories: { thing: { label: "Thing", kinds: ["purchase", "recipe", "free"] } },
    shapes: { thing: { w: 1, h: 1, d: 1 } },
    skillScale: { 1: { label: "a", example: "a" }, 2: { label: "b", example: "b" }, 3: { label: "c", example: "c" }, 4: { label: "d", example: "d" }, 5: { label: "e", example: "e" } },
    options: (p) => table[p.id] ?? [free("fallback")],
    verdict: (plan: Plan) => `total ${plan.totalCents}`,
    samples: [{ id: "s", name: "s", picture: "s", reading: parts, prices: { wood: woodPrice } }],
    recipes: { wood: WOOD },
    ...extra,
  });
}
