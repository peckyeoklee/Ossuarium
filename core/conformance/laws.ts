import { budgetSweep, frontier, solve, type Limits } from "../solver";
import type { Constraints, FrontierPoint, Result, Skill, SolverPart } from "../types";

export interface Case {
  parts: SolverPart[];
  constraints: Constraints;
  more: Limits;
}

export interface Law {
  name: string;
  check(c: Case): string | null;
}

interface Total {
  choice: number[];
  cost: number;
  minutes: number;
}

export const BRUTE_MAX_PARTS = 6;

export function allPlans(parts: readonly SolverPart[], skill: Skill): Total[] {
  return parts.reduce<Total[]>(
    (plans, part) =>
      plans.flatMap((p) =>
        part.options.flatMap((o, j) =>
          o.skill <= skill ? [{ choice: [...p.choice, j], cost: p.cost + o.cost, minutes: p.minutes + o.minutes }] : [],
        ),
      ),
    [{ choice: [], cost: 0, minutes: 0 }],
  );
}

const within = (p: Total, l: Limits) => p.cost <= l.budget && p.minutes <= l.minutes;

function best(plans: Total[], limits: Limits, key: (p: Total) => [number, number]): Total | null {
  return plans
    .filter((p) => within(p, limits))
    .reduce<Total | null>((b, p) => {
      if (b === null) return p;
      const [x1, y1] = key(p);
      const [x2, y2] = key(b);
      return x1 < x2 || (x1 === x2 && y1 < y2) ? p : b;
    }, null);
}

export const cheapestPlan = (plans: Total[], l: Limits) => best(plans, l, (p) => [p.cost, p.minutes]);
export const fastestPlan = (plans: Total[], l: Limits) => best(plans, l, (p) => [p.minutes, p.cost]);

export function paretoPairs(plans: Total[]): string[] {
  const pairs = plans.filter(
    (p) => !plans.some((q) => q.cost <= p.cost && q.minutes <= p.minutes && (q.cost < p.cost || q.minutes < p.minutes)),
  );
  return [...new Set(pairs.map((p) => `${p.cost}/${p.minutes}`))].sort();
}

function choicesOf(r: Result): number[][] {
  const points = r.feasible ? [r.choice] : r.closest ? [r.closest.choice] : [];
  return [...points, ...r.suggestions.map((s) => s.choice)];
}

function sumOf(parts: readonly SolverPart[], choice: number[]): { cost: number; minutes: number; skill: number } {
  return choice.reduce(
    (t, j, i) => {
      const o = parts[i]!.options[j]!;
      return { cost: t.cost + o.cost, minutes: t.minutes + o.minutes, skill: Math.max(t.skill, o.skill) };
    },
    { cost: 0, minutes: 0, skill: 1 },
  );
}

const raise = (c: Constraints, by: Partial<Limits>): Constraints => ({
  ...c,
  budget: c.budget + (by.budget ?? 0),
  minutes: c.minutes + (by.minutes ?? 0),
});

const brute = (c: Case) => c.parts.length <= BRUTE_MAX_PARTS;

function pointsMatch(parts: readonly SolverPart[], points: FrontierPoint[]): string | null {
  for (const p of points) {
    const s = sumOf(parts, p.choice);
    if (s.cost !== p.cost || s.minutes !== p.minutes) {
      return `point says ${p.cost}/${p.minutes} but its choice sums to ${s.cost}/${s.minutes}`;
    }
  }
  return null;
}

export const laws: Law[] = [
  {
    name: "5.1 chooses exactly one option per part",
    check({ parts, constraints }) {
      for (const choice of choicesOf(solve(parts, constraints))) {
        if (choice.length !== parts.length) return `choice has ${choice.length} entries for ${parts.length} parts`;
        const bad = choice.findIndex((j, i) => !Number.isInteger(j) || j < 0 || j >= parts[i]!.options.length);
        if (bad !== -1) return `part ${bad} has no option ${choice[bad]}`;
      }
      return null;
    },
  },
  {
    name: "5.2 totals equal the sums of the chosen options",
    check({ parts, constraints }) {
      const r = solve(parts, constraints);
      const points = [...(r.feasible ? [r] : r.closest ? [r.closest] : []), ...r.suggestions];
      return pointsMatch(parts, points) ?? pointsMatch(parts, frontier(parts, constraints.skill).points);
    },
  },
  {
    name: "5.3 returns a plan within budget, time and skill whenever one exists",
    check(c) {
      const r = solve(c.parts, c.constraints);
      if (r.feasible && !within(r, c.constraints)) return `plan ${r.cost}/${r.minutes} breaks the limits`;
      if (!brute(c)) return null;
      const exists = cheapestPlan(allPlans(c.parts, c.constraints.skill), c.constraints) !== null;
      return exists === r.feasible ? null : `brute force says feasible=${exists}, solver says ${r.feasible}`;
    },
  },
  {
    name: "5.4 never chooses an option above the user's skill",
    check({ parts, constraints }) {
      const r = solve(parts, constraints);
      for (const choice of choicesOf(r)) {
        const s = sumOf(parts, choice);
        if (s.skill > constraints.skill) return `uses skill ${s.skill} > ${constraints.skill}`;
        if (r.feasible && choice === r.choice && s.skill !== r.maxSkill) return `maxSkill ${r.maxSkill} != ${s.skill}`;
      }
      return null;
    },
  },
  {
    name: "5.5 picks the lowest cost, then the fewest minutes",
    check(c) {
      if (!brute(c)) return null;
      const r = solve(c.parts, c.constraints);
      const b = cheapestPlan(allPlans(c.parts, c.constraints.skill), c.constraints);
      if (!r.feasible || b === null) return null;
      return r.cost === b.cost && r.minutes === b.minutes ? null : `got ${r.cost}/${r.minutes}, best is ${b.cost}/${b.minutes}`;
    },
  },
  {
    name: "5.6 an infeasible result has reasons, the closest plan and suggestions from the frontier",
    check({ parts, constraints }) {
      const r = solve(parts, constraints);
      if (r.feasible) return null;
      if (r.reasons.length === 0 || r.reasons.some((x) => x.trim() === "")) return "no reason given";
      const f = frontier(parts, constraints.skill);
      if ((r.closest === null) !== (f.points.length === 0)) return "closest is missing although a plan exists";
      const onFrontier = new Set(f.points.map((p) => `${p.cost}/${p.minutes}`));
      if (r.closest && !onFrontier.has(`${r.closest.cost}/${r.closest.minutes}`)) return "closest is not on the frontier";
      if (r.closest && r.suggestions.length === 0) return "no suggestions although a plan exists";
      const off = r.suggestions.find((s) => !onFrontier.has(`${s.cost}/${s.minutes}`));
      return off ? `suggestion ${off.cost}/${off.minutes} is not on the frontier` : null;
    },
  },
  {
    name: "5.7 raising the budget keeps a feasible problem feasible and never raises the fastest time",
    check(c) {
      if (solve(c.parts, c.constraints).feasible && !solve(c.parts, raise(c.constraints, c.more)).feasible) {
        return "feasible problem became infeasible with more budget";
      }
      const sweep = budgetSweep(c.parts, c.constraints, c.constraints.budget + c.more.budget, 4);
      const plans = brute(c) ? allPlans(c.parts, c.constraints.skill) : null;
      let prev: Result | null = null;
      for (const step of sweep) {
        const r = step.result;
        if (prev?.feasible && !r.feasible) return `feasible at a lower budget, infeasible at ${step.budget}`;
        if (prev?.feasible && r.feasible && r.minutes > prev.minutes) return `fastest time rose at budget ${step.budget}`;
        if (plans) {
          const b = fastestPlan(plans, { budget: step.budget, minutes: c.constraints.minutes });
          if ((b === null) === r.feasible) return `sweep feasibility wrong at budget ${step.budget}`;
          if (b && r.feasible && (b.minutes !== r.minutes || b.cost !== r.cost)) {
            return `sweep at ${step.budget} gave ${r.cost}/${r.minutes}, fastest is ${b.cost}/${b.minutes}`;
          }
        }
        prev = r;
      }
      return null;
    },
  },
  {
    name: "5.8 raising the time limit never raises the cheapest cost",
    check(c) {
      const before = solve(c.parts, c.constraints);
      const after = solve(c.parts, raise(c.constraints, { minutes: c.more.minutes }));
      if (!before.feasible) return null;
      if (!after.feasible) return "feasible problem became infeasible with more time";
      return after.cost <= before.cost ? null : `cost rose from ${before.cost} to ${after.cost}`;
    },
  },
  {
    name: "frontier holds exactly the non-dominated (cost, minutes) pairs",
    check(c) {
      const { points } = frontier(c.parts, c.constraints.skill);
      const ordered = points.every((p, i) => i === 0 || (p.cost > points[i - 1]!.cost && p.minutes < points[i - 1]!.minutes));
      if (!ordered) return "frontier is not strictly cheaper-to-faster";
      if (!brute(c)) return null;
      const got = points.map((p) => `${p.cost}/${p.minutes}`).sort();
      const want = paretoPairs(allPlans(c.parts, c.constraints.skill));
      return got.join() === want.join() ? null : `frontier ${got.join(" ")} != ${want.join(" ")}`;
    },
  },
];
