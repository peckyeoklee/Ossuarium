// The pipeline steps as plain functions, so an app or demo can call each one. engine.ts composes them with a cache.
import { assemble } from "./assemble";
import { decide } from "./decide";
import { instruct } from "./instruct";
import { buildModel, checkTree } from "./model";
import { resolveOptions, type OptionCtx, type Pack } from "./pack";
import type { Model, Option, Part, PartResult, Plan, Price, Settings } from "./types";
import { needsConfirm } from "./vision";

export const EMPTY_VERDICT = "Nothing found in the picture.";
export type PriceFn = (key: string) => Price | null;

/** Confirm: a part is held back while its confidence is below 0.6 (exactly 0.6 passes), unless the user confirmed it. */
export function confirm(parts: readonly Part[], confirmedIds: Iterable<string> = []): Part[] {
  const ok = new Set(confirmedIds);
  return parts.map((p) => ({ ...p, needsConfirm: (p.needsConfirm || needsConfirm(p.confidence)) && !ok.has(p.id) }));
}

/** Model: a modelling failure gives "model unavailable" (the plan still prices). A bad tree still throws. */
export function model(pack: Pack, parts: readonly Part[], settings: Settings): Model | "model unavailable" {
  checkTree(parts);
  try {
    return buildModel(parts, pack.shapes, settings, pack.realise);
  } catch {
    return "model unavailable";
  }
}

/** Enumerate one part: the pack's options(part, ctx), with ctx.price injected. */
export function enumerate(pack: Pack, part: Part, parts: readonly Part[], m: Model | "model unavailable", settings: Settings, price: PriceFn): Option[] {
  const solid = m === "model unavailable" ? null : (m.solids.find((s) => s.partId === part.id && s.copy === 0) ?? null);
  const ctx: OptionCtx = {
    price,
    settings,
    solid,
    parent: parts.find((p) => p.id === part.parent) ?? null,
    children: parts.filter((p) => p.parent === part.id),
  };
  return resolveOptions(pack, part, ctx, pack.options(part, ctx));
}

export const decideParts = (pack: Pack, parts: readonly Part[], options: Map<string, Option[]>, settings: Settings): PartResult[] =>
  decide(parts, (id) => options.get(id) ?? [], settings, pack.objective, pack.judge).parts;

/** Verdict: the pack's one line, given the plan including its manual. An empty plan says nothing was found. */
export function verdict(pack: Pack, plan: Omit<Plan, "verdict">, empty: boolean): string {
  const line = pack.verdict({ ...plan, verdict: "" });
  return empty && !/nothing/i.test(line) ? EMPTY_VERDICT : line;
}

export { assemble, buildModel, checkTree, decide, instruct };
