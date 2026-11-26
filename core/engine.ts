import { assemble, perPart, problemOf, type Feasible, type JudgedPart, type Problem } from "./assemble";
import type { Pack } from "./pack";
import { explain, frontier, pick, type Frontier } from "./solver";
import type { Constraints, Copies, Dissection, Frame, Judged, Part, Plan, Result, Verdict } from "./types";
import { assumed, checkTree, isUnsure, stated, toParts } from "./vision";

export type { Feasible, JudgedPart, Problem, Unit } from "./assemble";
export type Infeasible = Extract<Result, { feasible: false }>;

export type Picked<T extends string, A, P> =
  | { kind: "planned"; result: Feasible; plan: Plan<T, A, P>; verdict: Verdict; explain: string[][] }
  | { kind: "infeasible"; result: Infeasible; explain: string[][] };

export type Outcome<T extends string, A, P> =
  | { kind: "needsConfirmation"; partIds: string[]; view: boolean }
  | { kind: "infeasible"; result: Infeasible; problem: Problem<T, A, P>; explain: string[][] }
  | {
      kind: "planned";
      result: Feasible;
      plan: Plan<T, A, P>;
      verdict: Verdict;
      problem: Problem<T, A, P>;
      frontier: Frontier;
    };

export type Solved<T extends string, A, P> = Extract<Outcome<T, A, P>, { kind: "planned" }>;

export interface PlacePatch {
  parent?: string | null;
  side?: string;
  copies?: Copies;
}

export interface PartPatch<A> {
  category?: string;
  label?: string;
  attrs?: A;
  place?: PlacePatch;
}

export interface Session<T extends string, A, P, S> {
  frame(): Frame;
  parts(): readonly Part<A>[];
  setDissection(dissection: Dissection<A>, options?: { seeded?: boolean }): void;
  confirm(partId: string, patch?: PartPatch<A>): void;
  setView(view: string): void;
  setSettings(settings: S): void;
  plan(constraints: Constraints): Promise<Outcome<T, A, P>>;
}

export const FORCED_HEADLINE = "Not every part can be made";

export function verdictOf<T extends string, A, P, S>(pack: Pack<T, A, P, S>, plan: Plan<T, A, P>, settings: S): Verdict {
  const v = pack.verdict(plan, settings);
  const forced = plan.lost
    .filter((l) => l.forced)
    .map((l) => `${plan.chosen.find((c) => c.part.id === l.partId)!.part.label}: every way to make it was ruled out`);
  if (forced.length === 0) return v;
  return { ok: false, headline: v.ok ? FORCED_HEADLINE : v.headline, reasons: [...forced, ...v.reasons] };
}

function settle<T extends string, A, P, S>(
  pack: Pack<T, A, P, S>,
  problem: Problem<T, A, P>,
  f: Frontier,
  limits: Constraints,
  settings: S,
  seeded: boolean,
): Picked<T, A, P> {
  const format = (n: number) => pack.objective.format(n);
  const result = pick(f, limits, format);
  const lines = explain(problem.units, result, limits, { options: problem.units.map((u) => u.options.map((o) => o.label)), format });
  const explainOf = perPart(problem.units, problem.judged.length, (_, k) => lines[k]!);
  if (!result.feasible) return { kind: "infeasible", result, explain: explainOf };
  const plan = assemble(pack, problem, result, lines, seeded);
  return { kind: "planned", result, plan, verdict: verdictOf(pack, plan, settings), explain: explainOf };
}

export function planAt<T extends string, A, P, S>(
  pack: Pack<T, A, P, S>,
  solved: Solved<T, A, P>,
  settings: S,
  limits: Constraints,
): Picked<T, A, P> {
  return settle(pack, solved.problem, solved.frontier, limits, settings, solved.plan.seeded);
}

function parentFirst<A>(parts: readonly Part<A>[], rank: (p: Part<A>) => number): Part<A>[] {
  const index = new Map(parts.map((p, i) => [p, i]));
  const children = new Map<string | null, Part<A>[]>();
  for (const p of parts) children.set(p.place.parent.value, [...(children.get(p.place.parent.value) ?? []), p]);
  const ready = [...(children.get(null) ?? [])];
  const out: Part<A>[] = [];
  while (ready.length > 0) {
    ready.sort((a, b) => rank(a) - rank(b) || index.get(a)! - index.get(b)!);
    const next = ready.shift()!;
    out.push(next);
    ready.push(...(children.get(next.id) ?? []));
  }
  return out;
}

const valuesOf = ({ category, label, attrs, place }: Part<unknown>) => [
  category,
  label,
  attrs,
  place.region,
  place.parent.value,
  place.side.value,
  place.layer,
  place.copies.value,
  place.twin,
];

export function createSession<T extends string, A, P, S>(pack: Pack<T, A, P, S>, initial: S): Session<T, A, P, S> {
  const order = new Map(pack.taxonomy.map((c, i) => [c.id, i]));
  const cache = new Map<string, { key: string; judged: Judged<T, P> }>();
  let settings = initial;
  let version = 0;
  let frame: Frame = { view: assumed(pack.views[0]!) };
  let parts: Part<A>[] = [];
  let seeded = false;

  const accept = (nextFrame: Frame, nextParts: Part<A>[]) => {
    checkTree({ frame: nextFrame, parts: nextParts }, pack);
    frame = nextFrame;
    parts = nextParts;
  };

  const judge = async (part: Part<A>, all: Part<A>[], f: Frame, s: S, v: number): Promise<JudgedPart<T, A, P>> => {
    const parent = all.find((p) => p.id === part.place.parent.value) ?? null;
    const children = all.filter((p) => p.place.parent.value === part.id);
    const key = JSON.stringify([v, f.view.value, valuesOf(part), parent && valuesOf(parent), children.map(valuesOf)]);
    const hit = cache.get(part.id);
    const judged = hit?.key === key ? hit.judged : await pack.judge(part, s, { frame: f, parent, children, parts: all });
    cache.set(part.id, { key, judged });
    return { part, ...judged };
  };

  const reroot = (next: Part<A>[], partId: string): Part<A>[] =>
    next.map((p) => (p.id !== partId && p.place.parent.value === null ? { ...p, place: { ...p.place, parent: stated(partId) } } : p));

  return {
    frame: () => frame,
    parts: () => parts,

    setDissection(d, options = {}) {
      accept(d.frame, toParts(d.parts));
      seeded = options.seeded ?? false;
    },

    confirm(partId, patch = {}) {
      const old = parts.find((p) => p.id === partId);
      if (!old) throw new Error(`no part "${partId}"`);
      const { place: change = {}, ...rest } = patch;
      const place = {
        ...old.place,
        ...(change.parent !== undefined && { parent: stated(change.parent) }),
        ...(change.side !== undefined && { side: stated(change.side) }),
        ...(change.copies !== undefined && { copies: stated(change.copies) }),
      };
      const next = parts.map((p) => (p === old ? { ...old, ...rest, place, needsConfirmation: false } : p));
      const becameRoot = change.parent === null && old.place.parent.value !== null;
      accept(frame, becameRoot ? reroot(next, partId) : next);
    },

    setView(view) {
      accept({ view: stated(view) }, parts);
    },

    setSettings(next) {
      settings = next;
      version++;
    },

    async plan(constraints) {
      const pending = parts.filter((p) => p.needsConfirmation).map((p) => p.id);
      const view = isUnsure(frame.view);
      if (pending.length > 0 || view) return { kind: "needsConfirmation", partIds: pending, view };
      const [f, all, s, v] = [frame, parts, settings, version];
      const ordered = parentFirst(all, (p) => order.get(p.category)!);
      const problem = problemOf(f, await Promise.all(ordered.map((p) => judge(p, all, f, s, v))));
      const solved = frontier(problem.units, constraints.skill);
      const picked = settle(pack, problem, solved, constraints, s, seeded);
      if (picked.kind === "infeasible") return { ...picked, problem };
      return { kind: "planned", result: picked.result, plan: picked.plan, verdict: picked.verdict, problem, frontier: solved };
    },
  };
}
