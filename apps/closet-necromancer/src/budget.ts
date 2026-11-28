import { perPart } from "../../../core/assemble";
import { planAt, type Picked, type Solved } from "../../../core/engine";
import { explain, fastest } from "../../../core/solver";
import type { Constraints } from "../../../core/types";
import pack, { type CostumeAttrs, type CostumeSettings, type Payload, type Tier } from "../../../packs/costume";

export type CostumeSolved = Solved<Tier, CostumeAttrs, Payload>;

/**
 * The plan a budget slider shows: the fastest mix within the budget and the time limit.
 * The engine's `planAt` picks the cheapest mix within its limits, so it is asked for that mix's own minutes.
 * Its explain lines would then compare against that narrower limit, so they are redone against the real one.
 */
export function planForBudget(solved: CostumeSolved, settings: CostumeSettings, limits: Constraints): Picked<Tier, CostumeAttrs, Payload> {
  const best = fastest(solved.frontier, limits);
  const minutes = best.feasible ? best.minutes : limits.minutes;
  const picked = planAt(pack, solved, settings, { ...limits, minutes });
  const { units, judged } = solved.problem;
  const lines = explain(units, picked.result, limits, { options: units.map((u) => u.options.map((o) => o.label)), format: pack.objective.format });
  const byPart = perPart(units, judged.length, (_, k) => lines[k]!);
  if (picked.kind !== "planned") return { ...picked, explain: byPart };
  const index = new Map(judged.map((j, i) => [j.part.id, i]));
  const chosen = picked.plan.chosen.map((c) => ({ ...c, explain: byPart[index.get(c.part.id)!] ?? c.explain }));
  return { ...picked, explain: byPart, plan: { ...picked.plan, chosen } };
}
