import type { Constraints, FrontierPoint, Result, Skill, SolverOption, SolverPart } from "./types";

export type Format = (amount: number) => string;

export interface Limits {
  budget: number;
  minutes: number;
}

export interface Frontier {
  skill: Skill;
  parts: readonly SolverPart[];
  blocked: string[];
  points: FrontierPoint[];
}

export interface SweepStep {
  budget: number;
  result: Result;
}

export interface ExplainLabels {
  options: readonly (readonly string[])[];
  format: Format;
}

interface Node {
  cost: number;
  minutes: number;
  option: number;
  prev: Node | null;
}

interface Totals {
  cost: number;
  minutes: number;
}

interface Allowed {
  index: number;
  cost: number;
  minutes: number;
}

const ROOT: Node = { cost: 0, minutes: 0, option: -1, prev: null };

function extend(nodes: Node[], options: Allowed[]): Node[] {
  const next: Node[] = [];
  for (const prev of nodes) {
    for (const o of options) next.push({ cost: prev.cost + o.cost, minutes: prev.minutes + o.minutes, option: o.index, prev });
  }
  next.sort((a, b) => a.cost - b.cost || a.minutes - b.minutes);
  const kept: Node[] = [];
  for (const n of next) if (kept.length === 0 || n.minutes < kept[kept.length - 1]!.minutes) kept.push(n);
  return kept;
}

function choiceOf(node: Node, length: number): number[] {
  const choice = new Array<number>(length);
  let n = node;
  for (let i = length - 1; i >= 0; i--) {
    choice[i] = n.option;
    n = n.prev!;
  }
  return choice;
}

export function frontier(parts: readonly SolverPart[], skill: Skill): Frontier {
  const allowed = parts.map((p) =>
    p.options.flatMap((o, index) => (o.skill <= skill ? [{ index, cost: o.cost, minutes: o.minutes }] : [])),
  );
  const blocked = parts.filter((_, i) => allowed[i]!.length === 0).map((p) => p.label);
  const nodes = blocked.length > 0 ? [] : allowed.reduce(extend, [ROOT]);
  const points = nodes.map((n) => ({ cost: n.cost, minutes: n.minutes, choice: choiceOf(n, parts.length) }));
  return { skill, parts, blocked, points };
}

function feasibleRange(points: FrontierPoint[], limits: Limits): { lo: number; hi: number } {
  const lo = points.findIndex((p) => p.minutes <= limits.minutes);
  let hi = -1;
  while (hi + 1 < points.length && points[hi + 1]!.cost <= limits.budget) hi++;
  return { lo, hi };
}

function chosenOptions(parts: readonly SolverPart[], choice: number[]): SolverOption[] {
  return parts.map((p, i) => p.options[choice[i]!]!);
}

function feasibleAt(f: Frontier, index: number): Result {
  const point = f.points[index]!;
  const maxSkill = chosenOptions(f.parts, point.choice).reduce<Skill>((m, o) => (o.skill > m ? o.skill : m), 1);
  const suggestions = [f.points[index - 1], f.points[index + 1]].filter((p) => p !== undefined);
  return { feasible: true, choice: point.choice, cost: point.cost, minutes: point.minutes, maxSkill, suggestions };
}

function limitReasons(points: FrontierPoint[], limits: Limits, hi: number, format: Format): string[] {
  const cheapest = points[0]!;
  const fastest = points[points.length - 1]!;
  const reasons: string[] = [];
  if (cheapest.cost > limits.budget) {
    reasons.push(`cheapest plan costs ${format(cheapest.cost)} > budget ${format(limits.budget)}`);
  }
  if (fastest.minutes > limits.minutes) {
    reasons.push(`fastest plan takes ${fastest.minutes} min > ${limits.minutes} min`);
  }
  if (reasons.length === 0) {
    reasons.push(
      `fastest plan within budget ${format(limits.budget)} takes ${points[hi]!.minutes} min > ${limits.minutes} min`,
    );
  }
  return reasons;
}

function overshoot(p: FrontierPoint, limits: Limits): number {
  const cost = Math.max(0, p.cost - limits.budget) / Math.max(limits.budget, 1);
  const minutes = Math.max(0, p.minutes - limits.minutes) / Math.max(limits.minutes, 1);
  return cost + minutes;
}

function infeasible(f: Frontier, limits: Limits, lo: number, hi: number, format: Format): Result {
  if (f.blocked.length > 0) {
    return {
      feasible: false,
      closest: null,
      reasons: f.blocked.map((label) => `no option for ${label} at skill ${f.skill}`),
      suggestions: [],
    };
  }
  const { points } = f;
  const closest = points.reduce((best, p) => (overshoot(p, limits) < overshoot(best, limits) ? p : best));
  const suggestions = [...new Set([points[hi] ?? points[0]!, points[lo] ?? points[points.length - 1]!])];
  return { feasible: false, closest, reasons: limitReasons(points, limits, hi, format), suggestions };
}

export function pick(f: Frontier, limits: Limits, format: Format = String): Result {
  const { lo, hi } = feasibleRange(f.points, limits);
  return lo !== -1 && lo <= hi ? feasibleAt(f, lo) : infeasible(f, limits, lo, hi, format);
}

export function fastest(f: Frontier, limits: Limits, format: Format = String): Result {
  const { lo, hi } = feasibleRange(f.points, limits);
  return lo !== -1 && lo <= hi ? feasibleAt(f, hi) : infeasible(f, limits, lo, hi, format);
}

export function solve(parts: readonly SolverPart[], constraints: Constraints, format: Format = String): Result {
  return pick(frontier(parts, constraints.skill), constraints, format);
}

export function budgetSweep(
  parts: readonly SolverPart[],
  constraints: Constraints,
  maxBudget: number,
  steps: number,
  format: Format = String,
): SweepStep[] {
  const f = frontier(parts, constraints.skill);
  return Array.from({ length: steps + 1 }, (_, k) => {
    const budget = Math.round((maxBudget * k) / steps);
    return { budget, result: fastest(f, { budget, minutes: constraints.minutes }, format) };
  });
}

function lossReason(o: SolverOption, chosen: SolverOption, totals: Totals, c: Constraints, format: Format): string {
  if (o.skill > c.skill) return `needs skill ${o.skill}`;
  const minutes = totals.minutes - chosen.minutes + o.minutes;
  if (minutes > c.minutes) return `total would be ${minutes} min > ${c.minutes} min`;
  const cost = totals.cost - chosen.cost + o.cost;
  if (cost > c.budget) return `total would cost ${format(cost)} > budget ${format(c.budget)}`;
  if (o.cost > chosen.cost) return `costs ${format(o.cost - chosen.cost)} more`;
  if (o.minutes > chosen.minutes) return `takes ${o.minutes - chosen.minutes} min more`;
  return "ties on cost and time";
}

function fitsSwap(o: SolverOption, chosen: SolverOption, totals: Totals, c: Constraints): boolean {
  return (
    o.skill <= c.skill &&
    totals.minutes - chosen.minutes + o.minutes <= c.minutes &&
    totals.cost - chosen.cost + o.cost <= c.budget
  );
}

function winReason(
  chosen: SolverOption,
  others: SolverOption[],
  totals: Totals,
  c: Constraints,
  feasible: boolean,
  format: Format,
): string {
  const values = `${format(chosen.cost)}, ${chosen.minutes} min`;
  if (!feasible) return `in the closest plan (${values})`;
  if (others.length === 0) return `chosen, the only option (${values})`;
  const cheaper = others.filter((o) => o.cost < chosen.cost);
  if (cheaper.length === 0) return `chosen, lowest cost (${values})`;
  if (cheaper.every((o) => !fitsSwap(o, chosen, totals, c))) return `chosen, cheapest that fits (${values})`;
  return `chosen, fastest within budget (${values})`;
}

function partLines(
  part: SolverPart,
  names: readonly string[],
  picked: number,
  totals: Totals,
  c: Constraints,
  feasible: boolean,
  format: Format,
): string[] {
  const chosen = part.options[picked]!;
  const others = part.options.map((o, j) => ({ o, j })).filter(({ j }) => j !== picked);
  const win = `${names[picked]}: ${winReason(chosen, others.map(({ o }) => o), totals, c, feasible, format)}`;
  return [win, ...others.map(({ o, j }) => `${names[j]}: ${lossReason(o, chosen, totals, c, format)}`)];
}

function blockedLines(part: SolverPart, names: readonly string[], skill: Skill): string[] {
  return part.options.map((o, j) => `${names[j]}: ${o.skill > skill ? `needs skill ${o.skill}` : `fits skill ${skill}`}`);
}

export function explain(
  parts: readonly SolverPart[],
  result: Result,
  constraints: Constraints,
  labels: ExplainLabels,
): string[][] {
  const choice = result.feasible ? result.choice : result.closest?.choice;
  if (choice === undefined) return parts.map((p, i) => blockedLines(p, labels.options[i]!, constraints.skill));
  const chosen = chosenOptions(parts, choice);
  const totals = {
    cost: chosen.reduce((s, o) => s + o.cost, 0),
    minutes: chosen.reduce((s, o) => s + o.minutes, 0),
  };
  return parts.map((p, i) =>
    partLines(p, labels.options[i]!, choice[i]!, totals, constraints, result.feasible, labels.format),
  );
}
