import fc from "fast-check";
import type { AnyPack } from "../pack";
import { SKILLS, type SolverOption, type SolverPart } from "../types";
import type { Case } from "./laws";

export interface Ranges {
  cost: number;
  minutes: number;
}

export interface Shape {
  parts: { min: number; max: number };
  options: { min: number; max: number };
  ranges: Ranges;
}

export interface PackOption extends SolverOption {
  tier: string;
}

export interface PackPart extends SolverPart {
  category: string;
  options: PackOption[];
}

const optionArb = (r: Ranges) =>
  fc.record({
    cost: fc.integer({ min: 0, max: r.cost }),
    minutes: fc.integer({ min: 0, max: r.minutes }),
    skill: fc.constantFrom(...SKILLS),
  });

export function solverPartsArb(shape: Shape): fc.Arbitrary<SolverPart[]> {
  const part = fc.array(optionArb(shape.ranges), { minLength: shape.options.min, maxLength: shape.options.max });
  return fc
    .array(part, { minLength: shape.parts.min, maxLength: shape.parts.max })
    .map((parts) => parts.map((options, i) => ({ label: `part ${i + 1}`, options })));
}

export function packPartsArb(pack: AnyPack, ranges: Ranges = { cost: 20, minutes: 30 }): fc.Arbitrary<PackPart[]> {
  const part = fc.constantFrom(...pack.taxonomy).chain((category) =>
    fc
      .array(fc.tuple(fc.constantFrom(...category.tiers), optionArb(ranges)), { minLength: 2, maxLength: 4 })
      .map((options) => ({
        category: category.id,
        options: options.map(([tier, o]) => ({ ...o, tier })),
      })),
  );
  return fc
    .array(part, { minLength: 1, maxLength: 40 })
    .map((parts) => parts.map((p, i) => ({ ...p, label: `${p.category} ${i + 1}` })));
}

function span(parts: readonly SolverPart[], key: "cost" | "minutes"): number {
  return parts.reduce((s, p) => s + Math.max(0, ...p.options.map((o) => o[key])), 0);
}

export function caseArb(partsArb: fc.Arbitrary<SolverPart[]>): fc.Arbitrary<Case> {
  return partsArb.chain((parts) => {
    const cost = span(parts, "cost");
    const minutes = span(parts, "minutes");
    return fc.record({
      parts: fc.constant(parts),
      constraints: fc.record({
        budget: fc.oneof(fc.integer({ min: 0, max: cost }), fc.constant(Number.MAX_SAFE_INTEGER)),
        minutes: fc.integer({ min: 0, max: minutes }),
        skill: fc.constantFrom(...SKILLS),
      }),
      more: fc.record({
        budget: fc.integer({ min: 0, max: Math.max(1, cost) }),
        minutes: fc.integer({ min: 0, max: Math.max(1, minutes) }),
      }),
    });
  });
}
