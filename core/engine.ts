import { assemble, type Feasible, type JudgedPart } from "./assemble";
import type { Pack } from "./pack";
import { explain, frontier, pick, type Frontier } from "./solver";
import type { Constraints, Judged, Part, Plan, Result, Verdict } from "./types";

export type { Feasible, JudgedPart } from "./assemble";
export type Infeasible = Extract<Result, { feasible: false }>;

export type Outcome<T extends string, A, P> =
  | { kind: "needsConfirmation"; partIds: string[] }
  | { kind: "infeasible"; result: Infeasible; judged: JudgedPart<T, A, P>[]; explain: string[][] }
  | {
      kind: "planned";
      result: Feasible;
      plan: Plan<T, A, P>;
      verdict: Verdict;
      judged: JudgedPart<T, A, P>[];
      frontier: Frontier;
    };

export type PartPatch<A> = Partial<Pick<Part<A>, "category" | "label" | "attrs">>;

export interface Session<T extends string, A, P, S> {
  parts(): readonly Part<A>[];
  setParts(parts: readonly Part<A>[], options?: { seeded?: boolean }): void;
  confirm(partId: string, patch?: PartPatch<A>): void;
  setSettings(settings: S): void;
  plan(constraints: Constraints): Promise<Outcome<T, A, P>>;
}

const fingerprint = (p: Part<unknown>) => JSON.stringify([p.category, p.label, p.attrs]);

export function createSession<T extends string, A, P, S>(pack: Pack<T, A, P, S>, initial: S): Session<T, A, P, S> {
  const order = new Map(pack.taxonomy.map((c, i) => [c.id, i]));
  const cache = new Map<string, { key: string; judged: Judged<T, P> }>();
  const format = (n: number) => pack.objective.format(n);
  let settings = initial;
  let version = 0;
  let parts: Part<A>[] = [];
  let seeded = false;

  const check = (p: Part<A>) => {
    if (!order.has(p.category)) throw new Error(`part "${p.id}": category "${p.category}" is not in ${pack.id}'s taxonomy`);
  };

  const judge = async (part: Part<A>, s: S, v: number): Promise<JudgedPart<T, A, P>> => {
    const key = `${v}:${fingerprint(part)}`;
    const hit = cache.get(part.id);
    const judged = hit?.key === key ? hit.judged : await pack.judge(part, s);
    cache.set(part.id, { key, judged });
    return { part, ...judged };
  };

  return {
    parts: () => parts,

    setParts(next, options = {}) {
      const ids = new Set(next.map((p) => p.id));
      if (ids.size !== next.length) throw new Error("part ids must be unique");
      next.forEach(check);
      parts = [...next];
      seeded = options.seeded ?? false;
    },

    confirm(partId, patch = {}) {
      const i = parts.findIndex((p) => p.id === partId);
      if (i === -1) throw new Error(`no part "${partId}"`);
      const confirmed = { ...parts[i]!, ...patch, needsConfirmation: false };
      check(confirmed);
      parts = parts.map((p, j) => (j === i ? confirmed : p));
    },

    setSettings(next) {
      settings = next;
      version++;
    },

    async plan(constraints) {
      const pending = parts.filter((p) => p.needsConfirmation).map((p) => p.id);
      if (pending.length > 0) return { kind: "needsConfirmation", partIds: pending };
      const s = settings;
      const v = version;
      const ordered = [...parts].sort((a, b) => order.get(a.category)! - order.get(b.category)!);
      const judged = await Promise.all(ordered.map((p) => judge(p, s, v)));
      const solverParts = judged.map((j) => ({ label: j.part.label, options: j.options }));
      const f = frontier(solverParts, constraints.skill);
      const result = pick(f, constraints, format);
      const lines = explain(solverParts, result, constraints, {
        options: judged.map((j) => j.options.map((o) => o.label)),
        format,
      });
      if (!result.feasible) return { kind: "infeasible", result, judged, explain: lines };
      const plan = assemble(pack, judged, result, lines, seeded);
      return { kind: "planned", result, plan, verdict: pack.verdict(plan, s), judged, frontier: f };
    },
  };
}
