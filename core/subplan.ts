import { createSession } from "./engine";
import type { AnyPack, SubPlanRef } from "./pack";
import type { Constraints, Skill } from "./types";

export type Registry = Readonly<Record<string, AnyPack>>;

export type SubPlan =
  | { ok: true; cost: number; minutes: number; skill: Skill; steps: string[] }
  | { ok: false; reason: string };

function refProblem(ref: SubPlanRef, registry: Registry): string | null {
  const target = registry[ref.pack];
  if (!target) return `sub-plan pack "${ref.pack}" is not registered`;
  if (!target.fixtures.some((f) => f.id === ref.planId)) return `"${ref.planId}" is not a plan in ${ref.pack}`;
  if (Object.keys(target.subPlans ?? {}).length > 0) {
    return `${ref.pack} has sub-plans of its own; sub-plans nest one level only`;
  }
  return null;
}

export function subPlanProblems(pack: AnyPack, registry: Registry): string[] {
  return Object.entries(pack.subPlans ?? {}).flatMap(([category, ref]) => {
    const target = registry[ref.pack];
    return [
      pack.taxonomy.some((c) => c.id === category) ? null : `"${category}" is not in ${pack.id}'s taxonomy`,
      refProblem(ref, registry),
      target && target.objective.unit !== pack.objective.unit
        ? `${ref.pack} counts cost in ${target.objective.unit}, ${pack.id} in ${pack.objective.unit}`
        : null,
    ].filter((p) => p !== null);
  });
}

export async function solveSubPlan(ref: SubPlanRef, registry: Registry, constraints: Constraints): Promise<SubPlan> {
  const problem = refProblem(ref, registry);
  if (problem) return { ok: false, reason: problem };
  const target = registry[ref.pack]!;
  const fixture = target.fixtures.find((f) => f.id === ref.planId)!;
  const session = createSession(target, fixture.settings);
  session.setDissection(fixture);
  for (const p of session.parts()) if (p.needsConfirmation) session.confirm(p.id);
  session.setView(fixture.frame.view.value);
  const out = await session.plan(constraints);
  if (out.kind === "planned") {
    const { totals, steps } = out.plan;
    return { ok: true, cost: totals.cost, minutes: totals.minutes, skill: totals.maxSkill, steps: steps.map((s) => s.text) };
  }
  const reasons = out.kind === "infeasible" ? out.result.reasons : [];
  return { ok: false, reason: `${target.name} "${fixture.title}": ${reasons.join("; ")}` };
}
