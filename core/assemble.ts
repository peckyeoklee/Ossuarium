import type { Objective } from "./pack";
import type { Frame, Judged, Option, Part, Plan, Result, SolverOption, SolverPart } from "./types";

export type JudgedPart<T extends string, A, P> = Judged<T, P> & { part: Part<A> };
export type Feasible = Extract<Result, { feasible: true }>;

export interface UnitOption<T extends string> extends SolverOption {
  label: string;
  tier: T;
  picks: number[];
}

export interface Unit<T extends string> extends SolverPart {
  members: number[];
  options: UnitOption<T>[];
}

export interface Problem<T extends string, A, P> {
  frame: Frame;
  judged: JudgedPart<T, A, P>[];
  units: Unit<T>[];
}

const copiesOf = (p: Part<unknown>) => p.place.copies.value.n;

function unitOf<T extends string, A, P>(judged: readonly JudgedPart<T, A, P>[], members: number[]): Unit<T> {
  const parts = members.map((m) => judged[m]!);
  const options = parts[0]!.options.flatMap((lead): UnitOption<T>[] => {
    const picks = parts.map((j) => j.options.findIndex((o) => o.id === lead.id));
    if (picks.includes(-1)) return [];
    const paired = picks.map((k, n) => ({ o: parts[n]!.options[k]!, n: copiesOf(parts[n]!.part) }));
    return [
      {
        label: lead.label,
        tier: lead.tier,
        picks,
        cost: paired.reduce((s, { o, n }) => s + o.cost * n, 0),
        minutes: paired.reduce((s, { o, n }) => s + o.minutes * n, 0),
        skill: paired.reduce((s, { o }) => (o.skill > s ? o.skill : s), lead.skill),
      },
    ];
  });
  return { label: parts.map((j) => j.part.label).join(" and "), members, options };
}

export function problemOf<T extends string, A, P>(frame: Frame, judged: JudgedPart<T, A, P>[]): Problem<T, A, P> {
  const index = new Map(judged.map((j, i) => [j.part.id, i]));
  const placed = new Set<number>();
  const units = judged.flatMap((j, i) => {
    if (placed.has(i)) return [];
    const twin = j.part.place.twin;
    const members = twin === null ? [i] : [i, index.get(twin)!];
    members.forEach((m) => placed.add(m));
    return [unitOf(judged, members)];
  });
  return { frame, judged, units };
}

export function perPart<T extends string, V>(units: readonly Unit<T>[], parts: number, byUnit: (u: Unit<T>, k: number, n: number) => V): V[] {
  const out = new Array<V>(parts);
  units.forEach((u, k) => u.members.forEach((m, n) => (out[m] = byUnit(u, k, n))));
  return out;
}

function stepsOf<T extends string, P>(partId: string, option: Option<T, P>, copies: number): Plan<T, unknown, P>["steps"] {
  const n = option.steps.length;
  const minutes = option.minutes * copies;
  return option.steps.map((text, k) => ({
    partId,
    text,
    skill: option.skill,
    minutes: Math.floor(minutes / n) + (k < minutes % n ? 1 : 0),
  }));
}

function unpaired<T extends string, A, P>({ judged, units }: Problem<T, A, P>): Plan<T, A, P>["excluded"] {
  return units.flatMap((u) =>
    u.members.length < 2
      ? []
      : u.members.flatMap((m, n) => {
          const kept = new Set(u.options.map((o) => o.picks[n]));
          const twin = u.members.filter((x) => x !== m).map((x) => judged[x]!.part.label).join(", ");
          return judged[m]!.options
            .filter((_, k) => !kept.has(k))
            .map((o) => ({ partId: judged[m]!.part.id, label: o.label, reason: `not possible for ${twin}, its mirror twin` }));
        }),
  );
}

export function assemble<T extends string, A, P>(
  pack: { id: string; objective: Objective; omitTier?: T },
  problem: Problem<T, A, P>,
  result: Feasible,
  explain: readonly string[][],
  seeded: boolean,
): Plan<T, A, P> {
  const { judged, units } = problem;
  const picks = perPart(units, judged.length, (u, k, n) => ({ unit: u, k, pick: u.options[result.choice[k]!]!.picks[n]! }));
  const chosen = judged.map((j, i) => ({ part: j.part, option: j.options[picks[i]!.pick]!, explain: explain[picks[i]!.k]! }));
  const byTier: Partial<Record<T, string[]>> = {};
  for (const c of chosen) (byTier[c.option.tier] ??= []).push(c.part.id);
  const omitted = (o: { tier: T }) => o.tier === pack.omitTier;
  return {
    packId: pack.id,
    seeded,
    frame: problem.frame,
    chosen,
    byTier,
    steps: chosen.flatMap((c) => stepsOf(c.part.id, c.option, copiesOf(c.part))),
    joints: chosen.flatMap(({ part }) => {
      const parentId = part.place.parent.value;
      return parentId === null ? [] : [{ childId: part.id, parentId, side: part.place.side.value }];
    }),
    lost: chosen.flatMap((c, i) =>
      omitted(c.option) ? [{ partId: c.part.id, forced: picks[i]!.unit.options.every(omitted) }] : [],
    ),
    excluded: [
      ...judged.flatMap((j) => j.excluded.map((e) => ({ partId: j.part.id, label: e.option.label, reason: e.reason }))),
      ...unpaired(problem),
    ],
    totals: {
      cost: result.cost,
      costLabel: pack.objective.format(result.cost),
      minutes: result.minutes,
      maxSkill: result.maxSkill,
    },
  };
}
