import { describe, expect, it } from "vitest";
import { createSession } from "./engine";
import { assertCents, assertPart, assertSettings, type Part, type PartResult, type Plan, type Settings } from "./types";
import { buy, free, make, mini, part, price, woodPrice } from "./conformance/__fixtures__/mini-pack";
import type { PackInput } from "./pack";
import type { RawOption } from "./types";

function run(table: Record<string, RawOption[]>, parts: Part[], settings: Partial<Settings> = {}, extra: Partial<PackInput> = {}, confirmed = true): Plan {
  const s = createSession({ pack: mini(table, extra), settings: { skill: 5, heightMm: 100, ...settings }, price: (k) => (k === "wood" ? woodPrice : null) });
  s.setParts(parts);
  if (confirmed) parts.forEach((p) => s.confirmPart(p.id));
  return s.plan();
}
const r = (plan: Plan, id: string): PartResult => plan.parts.find((x) => x.partId === id)!;
const pick = (plan: Plan, id: string) => {
  const x = r(plan, id);
  return x.status === "chosen" ? x.option.id : x.status;
};

describe("rules", () => {
  it("rule-a-needs-confirm-below-0.6", () => {
    const parts = [part("a"), part("lo", "a", 0.59), part("edge", "a", 0.6)];
    const plan = run({ a: [buy("x", 100)], lo: [buy("y", 100)], edge: [buy("z", 100)] }, parts, {}, {}, false);
    expect(r(plan, "lo").status).toBe("needsConfirm");
    expect(r(plan, "edge").status).toBe("chosen");
    expect(plan.totalCents).toBe(200);
  });

  it("rule-b-empty-plan", () => {
    const plan = run({ a: [free("f")] }, []);
    expect(plan.totalCents).toBe(0);
    expect(plan.parts).toEqual([]);
    expect(plan.verdict).toMatch(/nothing/i);
  });

  it("rule-c-cheapest-then-skill-then-id", () => {
    const t = { a: [buy("z", 100, 1), buy("b", 100, 2), buy("a", 100, 2), buy("pricey", 500), buy("zz", 100, 1)] };
    expect(pick(run(t, [part("a")]), "a")).toBe("z");
    expect(pick(run({ a: [buy("b", 100, 2), buy("a", 100, 2), buy("c", 300)] }, [part("a")]), "a")).toBe("a");
  });

  it("rule-d-skill-excluded-with-reason", () => {
    const plan = run({ a: [buy("hard", 100, 4), buy("easy", 900, 1)] }, [part("a")], { skill: 2 });
    const x = r(plan, "a");
    expect(x.status === "chosen" && x.option.id).toBe("easy");
    expect(x.status === "chosen" && x.excluded.map((e) => e.reason)).toEqual(["needs skill 4"]);
  });

  it("rule-e-blocked-part-continues", () => {
    const plan = run({ a: [buy("top", 100, 1)], b: [buy("h1", 100, 4), buy("h2", 100, 5)] }, [part("a"), part("b", "a")], { skill: 2 });
    expect(r(plan, "b")).toMatchObject({ status: "blocked", lowestSkillNeeded: 4 });
    expect(plan.totalCents).toBe(100);
  });

  it("rule-f-own-only-when-declared", () => {
    const t = { a: [buy("x", 500)] };
    expect(pick(run(t, [part("a")]), "a")).toBe("x");
    const plan = run(t, [part("a")], { own: ["a"] });
    expect(pick(plan, "a")).toBe("own:a");
    expect(plan.totalCents).toBe(0);
  });

  it("rule-g-null-cost-unpriced", () => {
    const plan = run({ a: [buy("x", 100)], b: [buy("n1", null), buy("n2", null)], c: [buy("n3", null), buy("y", 200)] }, [part("a"), part("b", "a"), part("c", "a")]);
    expect(r(plan, "b").status).toBe("unpriced");
    expect(pick(plan, "c")).toBe("y");
    expect(plan.unpriced).toBe(1);
    expect(plan.totalCents).toBe(300);
    expect(plan.links.length).toBeGreaterThan(0);
  });

  it("rule-j-zero-budget-free-only", () => {
    const plan = run({ a: [buy("x", 100), free("f")], b: [buy("y", 250)] }, [part("a"), part("b", "a")], { budget: 0 });
    expect(pick(plan, "a")).toBe("f");
    expect(r(plan, "b")).toMatchObject({ status: "notFree", gapCents: 250 });
    expect(plan.gap).toBe(250);
    expect(run({ a: [buy("x", 100)] }, [part("a")]).overage).toBeUndefined();
  });

  it("rule-k-overage-and-ranking", () => {
    const plan = run({ a: [buy("x", 100)], b: [buy("y", 900)], c: [buy("z", 400)] }, [part("a"), part("b", "a"), part("c", "a")], { budget: 1000 });
    expect(plan.overage).toBe(400);
    expect(plan.ranked).toEqual(["b", "c", "a"]);
  });

  it("rule-maxmakes-limits-recipes", () => {
    // wood pack costs 1000 once; each part's make costs 1000 alone, buy costs more or less
    const t = { a: [buy("ba", 5000), make("ma")], b: [buy("bb", 1500), make("mb")], c: [buy("bc", 1200), make("mc")] };
    const parts = [part("a"), part("b", "a"), part("c", "a")];
    const unlimited = run(t, parts);
    expect([pick(unlimited, "a"), pick(unlimited, "b"), pick(unlimited, "c")]).toEqual(["ma", "mb", "mc"]);
    const one = run(t, parts, { maxMakes: 1 });
    const made = ["a", "b", "c"].filter((id) => pick(one, id).startsWith("m"));
    expect(made).toEqual(["a"]); // greatest cents saved: 5000 - 1000
    expect(pick(one, "b")).toBe("bb");
    expect(["a", "b", "c"].filter((id) => pick(run(t, parts, { maxMakes: 0 }), id).startsWith("m"))).toEqual([]);
  });

  it("maxmakes-default-unlimited", () => {
    const t = { a: [make("ma")], b: [make("mb")], c: [make("mc")] };
    const plan = run(t, [part("a"), part("b", "a"), part("c", "a")]);
    expect(plan.parts.filter((x) => x.status === "chosen" && x.option.kind === "recipe")).toHaveLength(3);
  });

  it("rule-i-shared-material-counted-once", () => {
    const plan = run({ a: [make("ma")], b: [make("mb")] }, [part("a"), part("b", "a")]);
    const mats = plan.shopping.filter((l) => l.key === "material:wood");
    expect(mats).toHaveLength(1);
    expect(plan.totalCents).toBe(1000);
    expect(plan.sharedSavings).toBe(1000); // 2 x 1000 apart minus 1000 together
  });

  it("covers-counted-once", () => {
    const t = { a: [buy("one-a", 600), { ...buy("both", 700), covers: ["b"] }], b: [buy("one-b", 600)] };
    const plan = run(t, [part("a"), part("b", "a")]);
    expect(plan.totalCents).toBe(700);
    expect(r(plan, "b")).toMatchObject({ status: "chosen", coveredBy: "a" });
    expect(plan.shopping).toHaveLength(1);
  });

  it("money-is-integer-cents", () => {
    const plan = run({ a: [buy("x", 199)], b: [make("m")] }, [part("a", null, 1, 3), part("b", "a")]);
    for (const n of [plan.totalCents, plan.sharedSavings, ...plan.shopping.map((l) => l.cents)]) expect(Number.isInteger(n)).toBe(true);
    expect(plan.verdict).toBe(`total ${plan.totalCents}`);
  });

  it("validation-rangeerror-names-field", () => {
    expect(() => assertCents(1.5, "cost")).toThrow(/cost/);
    expect(() => assertCents(-1, "cost")).toThrow(RangeError);
    expect(() => assertPart({ ...part("a"), copies: 0 })).toThrow(/part "a" copies/);
    expect(() => assertPart({ ...part("a"), confidence: NaN })).toThrow(/confidence/);
    expect(() => assertSettings({ skill: 9 as never, heightMm: 10 })).toThrow(/settings\.skill/);
    expect(() => assertSettings({ skill: 1, heightMm: 10, budget: 1.2 })).toThrow(/settings\.budget/);
  });

  it("rule-h-price-has-evidence", () => {
    expect(() => price(1, { url: "" })).not.toThrow();
    const plan = run({ a: [buy("x", 100)] }, [part("a")]);
    expect(plan.shopping[0]!.price).toMatchObject({ source: "test shop", capturedAt: "2026-12-02", kind: "seeded" });
  });

  it("evidence-labels-and-no-estimates", () => {
    const plan = run({ a: [buy("x", null)] }, [part("a")]);
    expect(plan.totalCents).toBe(0);
    expect(plan.shopping).toEqual([]);
    expect(r(plan, "a").status).toBe("unpriced");
  });
});
