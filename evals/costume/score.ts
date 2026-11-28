import type { DissectedPart, Dissection } from "../../core/types";
import type { Case, ExpectedPart } from "./types";

const SAME: Record<string, string> = {
  trainers: "shoes", sneakers: "shoes", shoe: "shoes", boot: "boots", pants: "trousers", trouser: "trousers",
  cloak: "cape", robe: "dress", gown: "dress", tunic: "shirt", blouse: "shirt", top: "shirt", headscarf: "bandana",
  spectacles: "glasses", sunglasses: "glasses", eyeglasses: "glasses", eyepatch: "patch", tricorn: "hat", tricorne: "hat",
  bodice: "corset", waistcoat: "corset", vest: "corset", petticoat: "skirt", tutu: "skirt", underskirt: "skirt",
  coat: "jacket", bolero: "jacket", stick: "cane", pistol: "gun", blaster: "gun", satchel: "bag", purse: "bag", pouch: "bag",
};
const STOP = new Set(["the", "and", "with", "black", "white", "brown", "grey", "gray", "red", "blue", "pink", "cream", "dark", "long", "small"]);
export const words = (s: string) =>
  new Set(
    s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => SAME[w] ?? SAME[w.replace(/s$/, "")] ?? w.replace(/s$/, "")),
  );
export function labelSim(a: string, b: string): number {
  const x = words(a);
  const y = words(b);
  const both = [...x].filter((w) => y.has(w)).length;
  const any = new Set([...x, ...y]).size;
  return any === 0 ? 0 : both / any;
}

type Got = DissectedPart<unknown>;
const categoryOk = (e: ExpectedPart, g: Got) => g.category === e.category || (e.categoryAlt ?? []).includes(g.category);

export interface Pair {
  e: ExpectedPart;
  g: Got;
  categoryOk: boolean;
}

/** Pairs read parts with expected ones: same category first, by label likeness; then label-only pairs as category mistakes. */
export function match(expected: readonly ExpectedPart[], got: readonly Got[]): Pair[] {
  const cands = expected.flatMap((e) =>
    got.filter((g) => categoryOk(e, g)).map((g) => ({ e, g, s: 1 + labelSim(e.label, g.label) + (e.optional ? 0 : 0.01) })),
  );
  cands.sort((a, b) => b.s - a.s);
  const usedE = new Set<string>();
  const usedG = new Set<string>();
  const pairs: Pair[] = [];
  for (const c of cands) {
    if (usedE.has(c.e.key) || usedG.has(c.g.id)) continue;
    // Within a category, a pair needs some likeness unless it is the only part of that category on both sides.
    const alone = expected.filter((e) => categoryOk(e, c.g)).length === 1 && got.filter((g) => categoryOk(c.e, g)).length === 1;
    if (c.s - 1 < 0.2 && !alone) continue;
    usedE.add(c.e.key);
    usedG.add(c.g.id);
    pairs.push({ e: c.e, g: c.g, categoryOk: true });
  }
  // Leftovers in the same category pair up in order, so "a second top" still matches "a second top".
  for (const e of expected) {
    if (usedE.has(e.key)) continue;
    const g = got.find((x) => !usedG.has(x.id) && categoryOk(e, x));
    if (g) {
      usedE.add(e.key);
      usedG.add(g.id);
      pairs.push({ e, g, categoryOk: true });
    }
  }
  const loose = expected
    .filter((e) => !usedE.has(e.key))
    .flatMap((e) => got.filter((g) => !usedG.has(g.id)).map((g) => ({ e, g, s: labelSim(e.label, g.label) })))
    .filter((c) => c.s >= 0.34)
    .sort((a, b) => b.s - a.s);
  for (const c of loose) {
    if (usedE.has(c.e.key) || usedG.has(c.g.id)) continue;
    usedE.add(c.e.key);
    usedG.add(c.g.id);
    pairs.push({ e: c.e, g: c.g, categoryOk: false });
  }
  return pairs;
}

export interface Tally {
  ok: number;
  of: number;
}
const t = (ok: number, of: number): Tally => ({ ok, of });
export const rate = (x: Tally) => (x.of === 0 ? 1 : x.ok / x.of);

export interface CaseScore {
  id: string;
  view: Tally;
  /** Required parts found with an acceptable category. */
  recall: Tally;
  /** Read parts that are real costume parts (any expected part, optional included). */
  precision: Tally;
  root: Tally;
  parent: Tally;
  side: Tally;
  copies: Tally;
  /** Mistakes (extra or miscategorised parts) the reader marked unsure (< 0.6). */
  unsureOnMistakes: Tally;
  /** Correct parts the reader marked sure (>= 0.6). */
  sureOnCorrect: Tally;
  problems: string[];
}

export function scoreCase(c: Case, d: Dissection<unknown>): CaseScore {
  const pairs = match(c.parts, d.parts);
  const good = pairs.filter((p) => p.categoryOk);
  const keyOf = new Map(good.map((p) => [p.g.id, p.e.key]));
  const required = c.parts.filter((e) => !e.optional);
  const problems: string[] = [];

  const found = required.filter((e) => good.some((p) => p.e.key === e.key));
  for (const e of required) {
    if (found.includes(e)) continue;
    const wrong = pairs.find((p) => p.e.key === e.key);
    problems.push(wrong ? `${e.key}: read as ${wrong.g.category} "${wrong.g.label}", want ${e.category}` : `${e.key}: missed (${e.category} "${e.label}")`);
  }
  const extras = d.parts.filter((g) => !good.some((p) => p.g.id === g.id));
  for (const g of extras) if (!pairs.some((p) => p.g.id === g.id)) problems.push(`extra: ${g.category} "${g.label}" (${g.confidence.toFixed(2)})`);

  const rootE = c.parts.find((e) => e.parent === null)!;
  const rootG = d.parts.find((g) => g.place.parent.value === null);
  const rootOk = rootG !== undefined && keyOf.get(rootG.id) === rootE.key;
  if (!rootOk) problems.push(`root: got ${rootG ? `"${rootG.label}"` : "none"}, want ${rootE.key}`);

  const nonRoot = good.filter((p) => p.e.parent !== null);
  const parentOk = nonRoot.filter((p) => {
    const got = p.g.place.parent.value;
    const ok = got !== null && [p.e.parent, ...(p.e.parentAlt ?? [])].includes(keyOf.get(got) ?? `?${got}`);
    if (!ok) problems.push(`${p.e.key}: parent ${got === null ? "none" : (keyOf.get(got) ?? got)}, want ${p.e.parent}`);
    return ok;
  });
  const sideOk = nonRoot.filter((p) => {
    const ok = [p.e.side, ...(p.e.sideAlt ?? [])].includes(p.g.place.side.value);
    if (!ok) problems.push(`${p.e.key}: side ${p.g.place.side.value}, want ${p.e.side}`);
    return ok;
  });
  const copiesOk = good.filter((p) => p.g.place.copies.value.n === (p.e.copies ?? 1));
  const viewOk = [c.view, ...(c.viewAlt ?? [])].includes(d.frame.view.value);
  if (!viewOk) problems.push(`view: ${d.frame.view.value}, want ${c.view}`);

  const mistakes = [...extras];
  const sure = (g: Got) => g.confidence >= 0.6;
  return {
    id: c.id,
    view: t(Number(viewOk), 1),
    recall: t(found.length, required.length),
    precision: t(d.parts.length - extras.length, d.parts.length),
    root: t(Number(rootOk), 1),
    parent: t(parentOk.length, nonRoot.length),
    side: t(sideOk.length, nonRoot.length),
    copies: t(copiesOk.length, good.length),
    unsureOnMistakes: t(mistakes.filter((g) => !sure(g)).length, mistakes.length),
    sureOnCorrect: t(good.filter((p) => sure(p.g)).length, good.length),
    problems,
  };
}

export const FIELDS = ["view", "recall", "precision", "root", "parent", "side", "copies", "unsureOnMistakes", "sureOnCorrect"] as const;
export type Field = (typeof FIELDS)[number];

export function total(scores: readonly CaseScore[]): Record<Field, Tally> {
  return Object.fromEntries(
    FIELDS.map((f) => [f, scores.reduce((a, s) => t(a.ok + s[f].ok, a.of + s[f].of), t(0, 0))]),
  ) as Record<Field, Tally>;
}

/** One number to track runs by: the mean of the reading fields (calibration is reported, not averaged in). */
export function headline(all: Record<Field, Tally>): number {
  const r = rate(all.recall);
  const p = rate(all.precision);
  const f1 = r + p === 0 ? 0 : (2 * r * p) / (r + p);
  return (rate(all.view) + f1 + rate(all.root) + rate(all.parent) + rate(all.side) + rate(all.copies)) / 6;
}
