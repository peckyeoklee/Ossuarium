import type { AnyPack, Fixture } from "./pack";
import type { Claim, Dissection, DissectedPart, Part, Placement, Region } from "./types";

export interface VisionAdapter<I, A> {
  id: string;
  dissect(input: I): Promise<Dissection<A>>;
}

export const CONFIRM_BELOW = 0.6;
export const ASSUMED_CONFIDENCE = CONFIRM_BELOW;
export const VISION_TIMEOUT_MS = 15_000;

export class VisionError extends Error {
  constructor(
    readonly kind: "timeout" | "failed",
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "VisionError";
  }
}

export function withTimeout<I, A>(adapter: VisionAdapter<I, A>, ms = VISION_TIMEOUT_MS): VisionAdapter<I, A> {
  return {
    id: adapter.id,
    dissect: (input) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new VisionError("timeout", `${adapter.id} took longer than ${ms} ms`)), ms);
        Promise.resolve()
          .then(() => adapter.dissect(input))
          .then(resolve, (cause: unknown) => reject(new VisionError("failed", `${adapter.id} failed`, { cause })))
          .finally(() => clearTimeout(timer));
      }),
  };
}

export function fixtureAdapter<A, S>(fixture: Fixture<A, S>): VisionAdapter<unknown, A> & { seeded: true } {
  return { id: `fixture:${fixture.id}`, seeded: true, dissect: async () => ({ frame: fixture.frame, parts: fixture.parts }) };
}

export const seen = <V>(value: V, confidence: number): Claim<V> => ({ value, told: "seen", confidence });
export const assumed = <V>(value: V, confidence = ASSUMED_CONFIDENCE): Claim<V> => ({ value, told: "assumed", confidence });
export const stated = <V>(value: V): Claim<V> => ({ value, told: "stated", confidence: 1 });

export const WHOLE: Region = { x: 0, y: 0, w: 1, h: 1, turn: 0 };

export function defaultPlacement(
  pack: Pick<AnyPack, "taxonomy" | "sides">,
  category: string,
  region: Region,
  parent: Claim<string | null>,
): Placement {
  const d = pack.taxonomy.find((c) => c.id === category)?.defaults;
  return {
    region,
    parent,
    side: assumed(d?.side ?? pack.sides[0]!),
    layer: d?.layer ?? 0,
    copies: assumed(d?.copies ?? { n: 1, mirror: false }),
    twin: null,
  };
}

const claimsOf = (p: DissectedPart<unknown>): Claim<unknown>[] => [p.place.parent, p.place.side, p.place.copies];

export const isUnsure = (claim: Claim<unknown>) => claim.confidence < CONFIRM_BELOW;

export function toParts<A>(dissected: readonly DissectedPart<A>[]): Part<A>[] {
  return dissected.map((p) => ({
    ...p,
    needsConfirmation: p.confidence < CONFIRM_BELOW || claimsOf(p).some(isUnsure),
  }));
}

export type TreeProblem = "duplicate" | "category" | "claim" | "parent" | "cycle" | "root" | "twin";

export class TreeError extends Error {
  constructor(
    readonly partId: string | null,
    readonly problem: TreeProblem,
    detail: string,
  ) {
    super(`${partId === null ? "frame" : `part "${partId}"`}: ${detail}`);
    this.name = "TreeError";
  }
}

const isConfidence = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;

function claimProblem(p: DissectedPart<unknown>, sides: readonly string[]): string | null {
  const { side, copies, layer } = p.place;
  if (!isConfidence(p.confidence)) return `confidence ${p.confidence} is not between 0 and 1`;
  const bad = claimsOf(p).find((c) => !isConfidence(c.confidence));
  if (bad) return `a claim's confidence ${bad.confidence} is not between 0 and 1`;
  if (!sides.includes(side.value)) return `side "${side.value}" is not one of ${sides.join(", ")}`;
  if (!Number.isInteger(copies.value.n) || copies.value.n < 1) return `copies ${copies.value.n} is not a whole number from 1`;
  if (!Number.isFinite(layer)) return `layer ${layer} is not a number`;
  return null;
}

export function checkTree(d: Dissection<unknown>, pack: Pick<AnyPack, "id" | "taxonomy" | "views" | "sides">): void {
  const { view } = d.frame;
  if (!pack.views.includes(view.value) || !isConfidence(view.confidence)) {
    throw new TreeError(null, "claim", `view "${view.value}" is not one of ${pack.views.join(", ")}`);
  }
  const byId = new Map<string, DissectedPart<unknown>>();
  for (const p of d.parts) {
    if (byId.has(p.id)) throw new TreeError(p.id, "duplicate", "id is not unique");
    byId.set(p.id, p);
  }
  for (const p of d.parts) {
    if (!pack.taxonomy.some((c) => c.id === p.category)) {
      throw new TreeError(p.id, "category", `category "${p.category}" is not in ${pack.id}'s taxonomy`);
    }
    const problem = claimProblem(p, pack.sides);
    if (problem) throw new TreeError(p.id, "claim", problem);
    const parent = p.place.parent.value;
    if (parent !== null && !byId.has(parent)) throw new TreeError(p.id, "parent", `parent "${parent}" is not a part`);
    const twin = p.place.twin;
    if (twin !== null && (twin === p.id || byId.get(twin)?.place.twin !== p.id)) {
      throw new TreeError(p.id, "twin", `twin "${twin}" does not name it back`);
    }
  }
  for (const p of d.parts) {
    const chain = new Set<string>();
    for (let at: string | null = p.id; at !== null; at = byId.get(at)!.place.parent.value) {
      if (chain.has(at)) throw new TreeError(at, "cycle", "its parents loop back to it");
      chain.add(at);
    }
  }
  const roots = d.parts.filter((p) => p.place.parent.value === null);
  if (roots.length > 1) throw new TreeError(roots[1]!.id, "root", `is a second root; "${roots[0]!.id}" is already the root`);
}
