import { describe, expect, it } from "vitest";
import { definePack, defaultJudge, defaultLinks, defaultObjective, PackError } from "./pack";
import example from "../packs/example";
import { buy, make, mini, price } from "./conformance/__fixtures__/mini-pack";
import { confirmAllReader } from "./vision";
import type { Option } from "./types";

const input = () => ({ ...example });

describe("definePack", () => {
  it("definepack-requires-fields", () => {
    for (const field of ["id", "name", "categories", "shapes", "skillScale", "options", "verdict", "samples"] as const) {
      const bad = { ...input(), [field]: undefined } as never;
      expect(() => definePack(bad), field).toThrow(new RegExp(`pack\\.${field}`));
    }
  });

  it("definepack-optional-defaults", () => {
    const pack = definePack({ ...input(), objective: undefined, judge: undefined, reader: undefined, links: undefined });
    expect(pack.judge).toBe(defaultJudge);
    expect(pack.reader).toBe(confirmAllReader);
    expect(pack.links).toBe(defaultLinks);
    expect(pack.objective.unit).toBe("cents");
    expect(pack.theme).toBeUndefined();
    expect(pack.realise).toBeUndefined();
  });

  it("definepack-recipes-required-for-recipe", () => {
    expect(() => mini({ a: [make("m")] }, { recipes: undefined })).toThrow(/pack\.recipes/);
  });

  it("definepack-names-field", () => {
    expect(() => definePack({ ...input(), skillScale: {} as never })).toThrow(PackError);
    expect(() => definePack({ ...input(), skillScale: {} as never })).toThrow(/pack\.skillScale/);
  });

  it("subplans-field-typed", () => {
    const pack = definePack({ ...input(), subPlans: [{ packId: "other", category: "roof" }] });
    expect(pack.subPlans?.[0]?.packId).toBe("other");
  });

  it("objective-default-and-override", () => {
    expect(defaultObjective.compare(1, 2)).toBeLessThan(0);
    expect(defaultObjective.format(1234)).toBe("$12.34");
    const pack = definePack({ ...input(), objective: { unit: "kg", format: (n) => `${n} kg` } });
    expect(pack.objective.unit).toBe("kg");
    expect(pack.objective.format(3)).toBe("3 kg");
    expect(pack.objective.compare(1, 2)).toBeLessThan(0);
  });

  it("option-cost-matches-price", () => {
    expect(() => mini({ a: [{ ...buy("x", 500), cost: 499 }] })).toThrow(/does not equal price\.cents/);
    expect(() => mini({ a: [{ id: "x", kind: "purchase", tier: "t", skill: 1, cost: null, price: price(500) }] })).toThrow(/pack\./);
  });

  it("rule-h-price-has-evidence: definePack rejects a priced option without source or date", () => {
    expect(() => mini({ a: [{ ...buy("x", 500), price: price(500, { source: "" }) }] })).toThrow(/source/);
    expect(() => mini({ a: [{ ...buy("x", 500), price: price(500, { capturedAt: "" }) }] })).toThrow(/capturedAt/);
    expect(() => mini({ a: [{ id: "x", kind: "purchase", tier: "t", skill: 1, cost: 500 }] })).toThrow(/price/);
  });

  it("default-judge-hides-and-excludes", () => {
    const opt = (id: string, skill: 1 | 2 | 3 | 4 | 5, cost: number | null): Option => ({ id, partId: "p", kind: "purchase", tier: "t", skill, cost });
    const { kept, excluded } = defaultJudge([opt("a", 1, 5), opt("b", 4, 5), opt("c", 1, null)], { skill: 2, heightMm: 100 });
    expect(kept.map((o) => o.id)).toEqual(["a"]);
    expect(excluded.map((e) => e.reason)).toEqual(["needs skill 4", "no price found"]);
  });
});
