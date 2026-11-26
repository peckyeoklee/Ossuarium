import { describe, expect, it } from "vitest";
import { definePack, PackShapeError, type Level } from "./pack";
import type { Skill } from "./types";

const level = (n: Skill): Level => ({ level: n, label: `L${n}`, examples: ["cut"] });

const base = {
  id: "toy",
  name: "Toy",
  tiers: { make: { label: "Make" }, skip: { label: "Skip" } },
  taxonomy: [{ id: "body", label: "Body", tiers: ["make", "skip"] as ("make" | "skip")[], hints: [] }],
  views: ["front"],
  sides: ["on", "under"],
  difficulty: [level(1), level(2), level(3), level(4), level(5)] as const,
  objective: { label: "Effort", unit: "points", format: String },
  judge: async () => ({ options: [], excluded: [] }),
  verdict: () => ({ ok: true, headline: "Ready", reasons: [] }),
  theme: { layout: "grid" as const, tokens: {}, copy: {} },
  fixtures: [
    {
      id: "f",
      title: "F",
      seeded: true as const,
      frame: { view: { value: "front", told: "stated" as const, confidence: 1 } },
      parts: [],
      settings: null,
      minutes: 10,
      skill: 1 as Skill,
      budget: 10,
    },
  ],
};

const field = (make: () => unknown) => {
  try {
    make();
  } catch (e) {
    if (e instanceof PackShapeError) return e.field;
    throw e;
  }
  return null;
};

describe("definePack", () => {
  it("accepts views, sides, an omit tier and legal category defaults", () => {
    const taxonomy = [{ ...base.taxonomy[0]!, defaults: { side: "under", copies: { n: 2, mirror: true } } }];
    expect(field(() => definePack({ ...base, taxonomy, omitTier: "skip" }))).toBeNull();
  });

  it("names empty or repeated views and sides", () => {
    expect(field(() => definePack({ ...base, views: [] }))).toBe("views");
    expect(field(() => definePack({ ...base, sides: [] }))).toBe("sides");
    expect(field(() => definePack({ ...base, sides: ["on", "on"] }))).toBe("sides");
  });

  it("names a category default side that is not one of the pack's sides, and copies below one", () => {
    const withDefaults = (defaults: object) => [{ ...base.taxonomy[0]!, defaults }];
    expect(field(() => definePack({ ...base, taxonomy: withDefaults({ side: "top" }) }))).toBe("taxonomy[0].defaults.side");
    expect(field(() => definePack({ ...base, taxonomy: withDefaults({ copies: { n: 0, mirror: false } }) }))).toBe(
      "taxonomy[0].defaults.copies",
    );
  });

  it("names an omit tier that is not one of the pack's tiers", () => {
    expect(field(() => definePack({ ...base, omitTier: "drop" as "skip" }))).toBe("omitTier");
  });
});
