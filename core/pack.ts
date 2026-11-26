import type { DissectedPart, Judged, Part, Plan, Skill, Verdict } from "./types";

export interface Category<T extends string> {
  id: string;
  label: string;
  tiers: readonly T[];
  hints: string[];
}

export interface Level {
  level: Skill;
  label: string;
  examples: string[];
}

export interface Objective {
  label: string;
  unit: string;
  format(amount: number): string;
}

export interface Theme {
  layout: "bodyMap" | "timeline" | "grid" | "sheets";
  tokens: Record<string, string>;
  copy: Record<string, string>;
}

export interface SubPlanRef {
  pack: string;
  planId: string;
}

export interface Fixture<A, S> {
  id: string;
  title: string;
  seeded: true;
  parts: DissectedPart<A>[];
  settings: S;
  minutes: number;
  skill: Skill;
  budget: number;
}

export interface Pack<T extends string, A, P, S> {
  id: string;
  name: string;
  tiers: Record<T, { label: string }>;
  taxonomy: Category<T>[];
  difficulty: readonly [Level, Level, Level, Level, Level];
  objective: Objective;
  judge(part: Part<A>, settings: S): Promise<Judged<T, P>>;
  verdict(plan: Plan<T, A, P>, settings: S): Verdict;
  theme: Theme;
  fixtures: Fixture<A, S>[];
  subPlans?: Record<string, SubPlanRef>;
}

export type AnyPack = Pack<string, unknown, unknown, unknown>;

export class PackShapeError extends Error {
  constructor(
    readonly packId: string,
    readonly field: string,
    problem: string,
  ) {
    super(`pack "${packId}": ${field} ${problem}`);
    this.name = "PackShapeError";
  }
}

export function definePack<const T extends string, A, P, S>(p: Pack<T, A, P, S>): Pack<T, A, P, S> {
  const fail = (field: string, problem: string): never => {
    throw new PackShapeError(p.id, field, problem);
  };
  if (!/^[a-z][a-z0-9-]*$/.test(p.id)) fail("id", "must be kebab-case");
  const tierIds = Object.keys(p.tiers);
  if (tierIds.length === 0) fail("tiers", "must not be empty");
  if (p.taxonomy.length === 0) fail("taxonomy", "must not be empty");
  const seen = new Set<string>();
  p.taxonomy.forEach((c, i) => {
    if (seen.has(c.id)) fail(`taxonomy[${i}].id`, `"${c.id}" is not unique`);
    seen.add(c.id);
    if (c.tiers.length < 1 || c.tiers.length > 4) fail(`taxonomy[${i}].tiers`, "must have 1 to 4 tiers");
    c.tiers.forEach((t) => tierIds.includes(t) || fail(`taxonomy[${i}].tiers`, `"${t}" is not in tiers`));
  });
  if (p.difficulty.length !== 5) fail("difficulty", "must have exactly 5 levels");
  p.difficulty.forEach((l, i) => {
    if (l.level !== i + 1) fail(`difficulty[${i}].level`, `must be ${i + 1}`);
    if (l.examples.length === 0) fail(`difficulty[${i}].examples`, "must not be empty");
  });
  if (!["bodyMap", "timeline", "grid", "sheets"].includes(p.theme.layout)) fail("theme.layout", "is not a known layout");
  if (p.fixtures.length === 0) fail("fixtures", "must not be empty");
  return p;
}
