import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { caseArb, solverPartsArb } from "./conformance/generators";
import { laws } from "./conformance/laws";
import { budgetSweep, explain, frontier, pick, solve } from "./solver";
import type { Constraints, SolverPart } from "./types";

const tieHeavy = caseArb(
  solverPartsArb({ parts: { min: 0, max: 6 }, options: { min: 1, max: 4 }, ranges: { cost: 3, minutes: 3 } }),
);
const wide = caseArb(
  solverPartsArb({ parts: { min: 0, max: 6 }, options: { min: 1, max: 4 }, ranges: { cost: 1000, minutes: 600 } }),
);
const long = caseArb(
  solverPartsArb({ parts: { min: 7, max: 16 }, options: { min: 1, max: 4 }, ranges: { cost: 5, minutes: 5 } }),
);

describe.each(laws)("$name", (law) => {
  it.each([
    ["tie-heavy, up to 6 parts, brute-force checked", tieHeavy, 300],
    ["wide ranges, up to 6 parts, brute-force checked", wide, 150],
    ["7 to 16 parts", long, 100],
  ] as const)("%s", (_, arb, numRuns) => {
    fc.assert(
      fc.property(arb, (c) => {
        expect(law.check(c)).toBeNull();
      }),
      { numRuns },
    );
  });
});

const part = (label: string, ...options: [cost: number, minutes: number, skill: 1 | 2 | 3 | 4 | 5][]): SolverPart => ({
  label,
  options: options.map(([cost, minutes, skill]) => ({ cost, minutes, skill })),
});

const cape = part("cape", [40, 10, 1], [10, 30, 2], [0, 60, 4]);
const wig = part("wig", [25, 5, 1], [5, 40, 3]);
const at = (budget: number, minutes: number, skill: 1 | 2 | 3 | 4 | 5 = 5): Constraints => ({ budget, minutes, skill });
const points = (n: number) => `${n} pts`;

describe("solve", () => {
  it("picks the cheapest plan within budget and time", () => {
    expect(solve([cape, wig], at(100, 60))).toMatchObject({ feasible: true, choice: [1, 0], cost: 35, minutes: 35 });
  });

  it("drops options above the user's skill before solving", () => {
    expect(solve([cape, wig], at(100, 100, 2))).toMatchObject({ feasible: true, choice: [1, 0], maxSkill: 2 });
  });

  it("works with an effectively unlimited budget", () => {
    expect(solve([cape, wig], at(Number.MAX_SAFE_INTEGER, 69))).toMatchObject({
      feasible: true,
      choice: [2, 0],
      cost: 25,
      minutes: 65,
      maxSkill: 4,
    });
  });

  it("offers the neighbouring frontier plans as suggestions", () => {
    const r = solve([cape, wig], at(100, 60));
    expect(r.suggestions.map((p) => [p.cost, p.minutes])).toEqual([
      [25, 65],
      [65, 15],
    ]);
  });

  it("names the part that has no option at the user's skill", () => {
    expect(solve([part("horn", [3, 3, 4]), wig], at(100, 100, 2))).toEqual({
      feasible: false,
      closest: null,
      reasons: ["no option for horn at skill 2"],
      suggestions: [],
    });
  });

  it("says the cheapest plan is over budget, in the pack's unit", () => {
    expect(solve([cape, wig], at(4, 500), points)).toMatchObject({
      feasible: false,
      closest: { cost: 5, minutes: 100 },
      reasons: ["cheapest plan costs 5 pts > budget 4 pts"],
    });
  });

  it("says the fastest plan is over time", () => {
    expect(solve([cape, wig], at(1000, 10))).toMatchObject({
      feasible: false,
      reasons: ["fastest plan takes 15 min > 10 min"],
    });
  });

  it("explains a budget-time tradeoff and suggests both ways out", () => {
    const r = solve([cape, wig], at(30, 40), points);
    expect(r).toMatchObject({
      feasible: false,
      closest: { cost: 35, minutes: 35 },
      reasons: ["fastest plan within budget 30 pts takes 65 min > 40 min"],
    });
    expect(r.suggestions.map((p) => [p.cost, p.minutes])).toEqual([
      [25, 65],
      [35, 35],
    ]);
  });

  it("answers new limits from one frontier without re-solving", () => {
    const f = frontier([cape, wig], 5);
    for (const minutes of [15, 35, 65, 70, 100]) {
      expect(pick(f, { budget: 100, minutes })).toEqual(solve([cape, wig], at(100, minutes)));
    }
  });
});

describe("budgetSweep", () => {
  it("gives the fastest plan within each budget step", () => {
    const sweep = budgetSweep([cape, wig], at(0, 70), 70, 7);
    expect(sweep.map((s) => s.budget)).toEqual([0, 10, 20, 30, 40, 50, 60, 70]);
    expect(sweep.map((s) => (s.result.feasible ? s.result.minutes : null))).toEqual([
      null,
      null,
      70,
      65,
      35,
      35,
      35,
      15,
    ]);
  });
});

const names = { options: [["Buy", "Sew", "Paint"], ["Buy wig", "Yarn wig"]], format: points };

describe("explain", () => {
  it("says why the chosen option won and why each other option lost", () => {
    const c = at(100, 60);
    expect(explain([cape, wig], solve([cape, wig], c), c, names)).toEqual([
      ["Sew: chosen, cheapest that fits (10 pts, 30 min)", "Buy: costs 30 pts more", "Paint: total would be 65 min > 60 min"],
      ["Buy wig: chosen, cheapest that fits (25 pts, 5 min)", "Yarn wig: total would be 70 min > 60 min"],
    ]);
  });

  it("names the skill an option needs", () => {
    const c = at(100, 60, 3);
    expect(explain([cape, wig], solve([cape, wig], c), c, names)[0]).toContain("Paint: needs skill 4");
  });

  it("names the budget a swap would break", () => {
    const c = at(36, 60);
    expect(explain([cape, wig], solve([cape, wig], c), c, names)[0]).toContain(
      "Buy: total would cost 65 pts > budget 36 pts",
    );
  });

  it("covers lowest cost, slower equal cost, ties and a single option", () => {
    const parts = [part("eye", [0, 5, 1], [3, 2, 1]), part("arm", [2, 5, 1], [2, 7, 1], [2, 5, 1]), part("leg", [1, 1, 1])];
    const labels = { options: [["Flat", "Fold"], ["Box", "Prism", "Box again"], ["Flat leg"]], format: points };
    const c = at(100, 100);
    expect(explain(parts, solve(parts, c), c, labels)).toEqual([
      ["Flat: chosen, lowest cost (0 pts, 5 min)", "Fold: costs 3 pts more"],
      ["Box: chosen, lowest cost (2 pts, 5 min)", "Prism: takes 2 min more", "Box again: ties on cost and time"],
      ["Flat leg: chosen, the only option (1 pts, 1 min)"],
    ]);
  });

  it("explains the closest plan when nothing fits", () => {
    const c = at(30, 40);
    expect(explain([cape, wig], solve([cape, wig], c), c, names)[0]![0]).toBe("Sew: in the closest plan (10 pts, 30 min)");
  });

  it("lists which options fit the skill when a part blocks the plan", () => {
    const parts = [part("horn", [3, 3, 4]), wig];
    const c = at(100, 100, 2);
    expect(explain(parts, solve(parts, c), c, { options: [["Cone"], ["Buy wig", "Yarn wig"]], format: points })).toEqual([
      ["Cone: needs skill 4"],
      ["Buy wig: fits skill 2", "Yarn wig: needs skill 3"],
    ]);
  });

  it("says when a sweep step chose speed over a cheaper option", () => {
    const c = at(40, 70);
    const step = budgetSweep([cape, wig], c, 40, 1)[1]!;
    expect(explain([cape, wig], step.result, c, names)[0]).toEqual([
      "Sew: chosen, fastest within budget (10 pts, 30 min)",
      "Buy: total would cost 65 pts > budget 40 pts",
      "Paint: takes 30 min more",
    ]);
  });
});
