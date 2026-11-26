import { describe, expect, it } from "vitest";
import { definePack, type Level } from "./pack";
import type { Part, Skill } from "./types";
import { solveSubPlan, subPlanProblems, type Registry } from "./subplan";
import { defaultPlacement, seen, stated, WHOLE } from "./vision";

const level = (n: Skill): Level => ({ level: n, label: `L${n}`, examples: ["stir"] });
const difficulty = [level(1), level(2), level(3), level(4), level(5)] as const;
const cents = { label: "Money", unit: "cents", format: (n: number) => `${n} cents` };
const theme = { layout: "timeline" as const, tokens: {}, copy: {} };
const space = { views: ["top"], sides: ["in"] };
const frame = { view: stated("top") };

const prices: Record<string, { cook: [number, number, Skill]; buy: [number, number, Skill] }> = {
  base: { cook: [50, 20, 2], buy: [300, 0, 1] },
  colour: { cook: [20, 10, 1], buy: [150, 0, 1] },
};

const inBowl = (category: string, parent: string | null) =>
  defaultPlacement({ ...space, taxonomy: [] }, category, WHOLE, seen(parent, 1));

const kitchenShape = {
  name: "Kitchen",
  tiers: { cook: { label: "Cook" }, buy: { label: "Buy" } },
  taxonomy: [
    { id: "base", label: "Base", tiers: ["cook", "buy"] as const, hints: [] },
    { id: "colour", label: "Colour", tiers: ["cook", "buy"] as const, hints: [] },
  ],
  ...space,
  difficulty,
  objective: cents,
  async judge(part: Part<null>) {
    const tiers = ["cook", "buy"] as const;
    const options = tiers.map((tier) => {
      const [cost, minutes, skill] = prices[part.category]![tier];
      return { id: tier, partId: part.id, tier, label: tier, cost, minutes, skill, steps: [`${tier} ${part.label}`], payload: null };
    });
    return { options, excluded: [] };
  },
  verdict: () => ({ ok: true, headline: "Ready", reasons: [] }),
  theme,
  fixtures: [
    {
      id: "fake-blood",
      title: "Fake blood",
      seeded: true as const,
      frame: { view: seen("top", 0.2) },
      parts: [
        { id: "syrup", category: "base", label: "syrup", confidence: 1, attrs: null, place: inBowl("base", null) },
        { id: "dye", category: "colour", label: "dye", confidence: 0.3, attrs: null, place: inBowl("colour", "syrup") },
      ],
      settings: null,
      minutes: 60,
      skill: 5 as Skill,
      budget: 1000,
    },
  ],
};

const kitchen = definePack({ id: "kitchen", ...kitchenShape });
const nestedKitchen = definePack({
  id: "nested-kitchen",
  ...kitchenShape,
  subPlans: { base: { pack: "kitchen", planId: "fake-blood" } },
});

const costume = (subPlans: Record<string, { pack: string; planId: string }>, unit = "cents") =>
  definePack({
    id: "costume",
    name: "Costume",
    tiers: { buy: { label: "Buy" }, build: { label: "Build" } },
    taxonomy: [{ id: "wound", label: "Wound", tiers: ["buy", "build"], hints: [] }],
    ...space,
    difficulty,
    objective: { ...cents, unit },
    judge: async () => ({ options: [], excluded: [] }),
    verdict: () => ({ ok: true, headline: "Ready", reasons: [] }),
    theme,
    fixtures: [
      { id: "zombie", title: "Zombie", seeded: true, frame, parts: [], settings: null, minutes: 60, skill: 3, budget: 500 },
    ],
    subPlans,
  });

const registry: Registry = { kitchen: kitchen, "nested-kitchen": nestedKitchen };
const blood = { pack: "kitchen", planId: "fake-blood" };

describe("solveSubPlan", () => {
  it("takes the option's cost, minutes and skill from the solved sub-plan", async () => {
    expect(await solveSubPlan(blood, registry, { budget: 1000, minutes: 60, skill: 5 })).toEqual({
      ok: true,
      cost: 70,
      minutes: 30,
      skill: 2,
      steps: ["cook syrup", "cook dye"],
    });
  });

  it("solves with the caller's skill and remaining time", async () => {
    expect(await solveSubPlan(blood, registry, { budget: 1000, minutes: 15, skill: 5 })).toMatchObject({
      ok: true,
      cost: 320,
      minutes: 10,
      skill: 1,
    });
    expect(await solveSubPlan(blood, registry, { budget: 1000, minutes: 60, skill: 1 })).toMatchObject({ cost: 320 });
  });

  it("carries the sub-plan's reason when it is infeasible", async () => {
    expect(await solveSubPlan(blood, registry, { budget: 100, minutes: 15, skill: 5 })).toEqual({
      ok: false,
      reason: 'Kitchen "Fake blood": fastest plan within budget 100 cents takes 30 min > 15 min',
    });
  });

  it("refuses a sub-plan that has sub-plans of its own", async () => {
    const r = await solveSubPlan({ pack: "nested-kitchen", planId: "fake-blood" }, registry, {
      budget: 1000,
      minutes: 60,
      skill: 5,
    });
    expect(r).toEqual({ ok: false, reason: "nested-kitchen has sub-plans of its own; sub-plans nest one level only" });
  });
});

describe("subPlanProblems", () => {
  it("accepts a reference to a registered pack and plan", () => {
    expect(subPlanProblems(costume({ wound: blood }), registry)).toEqual([]);
  });

  it("names unknown packs, unknown plans, unknown categories, nesting and unit mismatches", () => {
    const pack = costume({
      wound: { pack: "bakery", planId: "x" },
      scar: { pack: "kitchen", planId: "custard" },
      bruise: { pack: "nested-kitchen", planId: "fake-blood" },
    });
    expect(subPlanProblems(pack, registry)).toEqual([
      'sub-plan pack "bakery" is not registered',
      '"scar" is not in costume\'s taxonomy',
      '"custard" is not a plan in kitchen',
      '"bruise" is not in costume\'s taxonomy',
      "nested-kitchen has sub-plans of its own; sub-plans nest one level only",
    ]);
    expect(subPlanProblems(costume({ wound: blood }, "points"), registry)).toEqual([
      "kitchen counts cost in cents, costume in points",
    ]);
  });
});
