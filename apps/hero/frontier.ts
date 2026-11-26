import { assemble, type Feasible } from "../../core/assemble";
import type { Outcome } from "../../core/engine";
import type { Pack } from "../../core/pack";
import { explain, pick } from "../../core/solver";
import type { Constraints, Plan, Result, Verdict } from "../../core/types";

export type Solved<T extends string, A, P> = Extract<Outcome<T, A, P>, { kind: "planned" }>;

export type Picked<T extends string, A, P> =
  | { kind: "planned"; result: Feasible; plan: Plan<T, A, P>; verdict: Verdict; explain: string[][] }
  | { kind: "infeasible"; result: Extract<Result, { feasible: false }>; explain: string[][] };

export function planAt<T extends string, A, P, S>(
  pack: Pack<T, A, P, S>,
  solved: Solved<T, A, P>,
  settings: S,
  limits: Constraints,
): Picked<T, A, P> {
  const format = (n: number) => pack.objective.format(n);
  const result = pick(solved.frontier, limits, format);
  const options = solved.judged.map((j) => j.options.map((o) => o.label));
  const lines = explain(solved.frontier.parts, result, limits, { options, format });
  if (!result.feasible) return { kind: "infeasible", result, explain: lines };
  const plan = assemble(pack, solved.judged, result, lines, solved.plan.seeded);
  return { kind: "planned", result, plan, verdict: pack.verdict(plan, settings), explain: lines };
}
