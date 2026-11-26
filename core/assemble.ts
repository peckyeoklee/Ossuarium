import type { Objective } from "./pack";
import type { Judged, Option, Part, Plan, Result } from "./types";

export type JudgedPart<T extends string, A, P> = Judged<T, P> & { part: Part<A> };
export type Feasible = Extract<Result, { feasible: true }>;

function stepsOf<T extends string, P>(partId: string, option: Option<T, P>): Plan<T, unknown, P>["steps"] {
  const n = option.steps.length;
  return option.steps.map((text, k) => ({
    partId,
    text,
    skill: option.skill,
    minutes: Math.floor(option.minutes / n) + (k < option.minutes % n ? 1 : 0),
  }));
}

export function assemble<T extends string, A, P>(
  pack: { id: string; objective: Objective },
  judged: readonly JudgedPart<T, A, P>[],
  result: Feasible,
  explain: readonly string[][],
  seeded: boolean,
): Plan<T, A, P> {
  const chosen = judged.map((j, i) => ({ part: j.part, option: j.options[result.choice[i]!]!, explain: explain[i]! }));
  const byTier: Partial<Record<T, string[]>> = {};
  for (const c of chosen) (byTier[c.option.tier] ??= []).push(c.part.id);
  return {
    packId: pack.id,
    seeded,
    chosen,
    byTier,
    steps: chosen.flatMap((c) => stepsOf(c.part.id, c.option)),
    excluded: judged.flatMap((j) => j.excluded.map((e) => ({ partId: j.part.id, label: e.option.label, reason: e.reason }))),
    totals: {
      cost: result.cost,
      costLabel: pack.objective.format(result.cost),
      minutes: result.minutes,
      maxSkill: result.maxSkill,
    },
  };
}
