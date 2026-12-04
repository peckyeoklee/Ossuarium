// From a reading and the wearer's choices to the flat-pack manual the screen shows. Pure: no DOM, no fetch.
import { createSession, type GetHow, type Judge, type Manual, type Option, type Part, type Plan, type Skill } from "../../../core/index";
import pack, { describeOption, prices, readyMade } from "../../../packs/costume";
import { asName, type Reading } from "./reading";

/** The wearer's height: the model is scaled to it, so recipe quantities fit a person. */
export const HEIGHT_MM = 1700;

/** "Change a part": what the wearer asked for one part. */
export type Want = "own" | "buy" | "make";

export interface Choices {
  skill: Skill;
  /** integer cents; undefined = no limit. */
  budget?: number;
  /** unsure parts the wearer kept (the engine counts them once confirmed). */
  confirmed: string[];
  /** per part: own it, buy it or make it. Absent = let the engine pick the cheapest. */
  want: Record<string, Want>;
}

const KIND: Record<Exclude<Want, "own">, Option["kind"]> = { buy: "purchase", make: "recipe" };

/** A hat's brim follows the hat: the wearer changes the hat, and the brim is got the same way. */
export function brimOf(parts: readonly Part[], hatId: string): Part | undefined {
  const hat = parts.find((p) => p.id === hatId);
  return hat ? parts.find((p) => p.id === hat.parent && p.category === "brim") : undefined;
}
export const isBrim = (p: Part) => p.category === "brim";

/** The wants with each hat's want copied to its brim, and confirmations copied the same way. */
export function expand(parts: readonly Part[], c: Choices): Choices {
  const want = { ...c.want };
  const confirmed = new Set(c.confirmed);
  for (const p of parts) {
    const brim = p.category === "headwear" ? brimOf(parts, p.id) : undefined;
    if (!brim) continue;
    if (c.want[p.id]) want[brim.id] = c.want[p.id]!;
    else delete want[brim.id];
    if (confirmed.has(p.id)) confirmed.add(brim.id);
  }
  return { ...c, want, confirmed: [...confirmed] };
}

/** The pack's judge, then the wearer's wish: keep only the wanted kind when it has a usable option. */
export function wantJudge(base: Judge, want: Choices["want"]): Judge {
  return (options, settings) => {
    const judged = base(options, settings);
    const w = options[0] && want[options[0].partId];
    if (!w || w === "own") return judged;
    const match = judged.kept.filter((o) => o.kind === KIND[w]);
    if (match.length === 0) return judged;
    const passed = judged.kept.filter((o) => o.kind !== KIND[w]).map((option) => ({ option, reason: `you asked to ${w} it` }));
    return { kept: match, excluded: [...judged.excluded, ...passed] };
  };
}

/** Confirm, Model, Enumerate, Decide, Assemble, Instruct and Verdict for one reading and one set of choices. */
export function solve(reading: Reading, choices: Choices): { plan: Plan; parts: Part[] } {
  const c = expand(reading.parts, choices);
  const own = Object.entries(c.want).flatMap(([id, w]) => (w === "own" ? [id] : []));
  const session = createSession({
    pack: { ...pack, judge: wantJudge(pack.judge, c.want) },
    settings: { skill: c.skill, heightMm: HEIGHT_MM, own, ...(c.budget !== undefined ? { budget: c.budget } : {}) },
    price: (key) => prices[key] ?? null,
  });
  session.setParts(reading.parts);
  for (const id of c.confirmed) session.confirmPart(id);
  return { plan: session.plan(), parts: session.parts() };
}

/**
 * Whether the wearer can switch a part to a way of getting it, and why not. Owning is always possible. Asks the
 * pack for the part's options (prices from the same catalogue the plan uses): a purchase needs a price, a recipe
 * needs every material priced, and both need the wearer's skill.
 */
export function canGet(parts: readonly Part[], partId: string, want: Want, skill: Skill): { ok: true } | { ok: false; why: string } {
  if (want === "own") return { ok: true };
  const part = parts.find((p) => p.id === partId);
  if (!part) return { ok: false, why: "Not in this costume" };
  const raw = pack.options(part, {
    price: (key) => prices[key] ?? null,
    settings: { skill, heightMm: HEIGHT_MM },
    parent: parts.find((p) => p.id === part.parent) ?? null,
    children: parts.filter((p) => p.parent === part.id),
    solid: null,
  }).filter((o) => o.kind === KIND[want] && !o.covers?.length);
  if (raw.length === 0) return { ok: false, why: want === "buy" ? "Nothing to buy for this part" : "No way to make this part" };
  const priced = raw.filter((o) => (o.kind === "recipe" ? (o.materials ?? []).every((m) => prices[m]) : o.cost !== null && o.cost !== undefined));
  if (priced.length === 0) return { ok: false, why: "No price found" };
  if (priced.some((o) => o.skill <= skill)) return { ok: true };
  const need = Math.min(...priced.map((o) => o.skill)) as Skill;
  return { ok: false, why: `Needs skill ${need}: ${pack.skillScale[need].label.toLowerCase()}` };
}

/** The tile note for an "In the box" line, in plain words instead of the pack's tier ids. */
function noteFor(part: Part | undefined, how: GetHow, optionId: string | undefined, note: string | undefined): string | undefined {
  if (note?.startsWith("comes with")) return "Comes with the hat";
  if (how === "own") return "From your wardrobe";
  if (how === "missing") {
    const m = note ? /^needs skill (\d)$/.exec(note) : null;
    return m ? `Needs skill ${m[1]}: ${pack.skillScale[Number(m[1]) as Skill].label.toLowerCase()}` : note;
  }
  if (!part || !optionId) return undefined;
  const id = optionId.replace(/\+brim$/, "");
  if (how === "buy") return id === "buy:with-hat" ? "Comes with the hat" : (readyMade[id.slice(4)]?.name ?? "Ready-made");
  return describeOption(part, id).label;
}

/** The engine's manual with the app's title, names and notes. Steps, diagrams and prices are left as the engine made them. */
export function present(manual: Manual, parts: readonly Part[], title: string): Manual {
  const byId = new Map(parts.map((p) => [p.id, p]));
  return {
    ...manual,
    title,
    // a ready-made purchase is listed by its name; the engine's "(buy)" marker is for its own lists
    materials: manual.materials.map((m) => ({ ...m, label: m.label.replace(/\s*\(buy\)$/, "") })),
    inTheBox: manual.inTheBox.map((l) => {
      const note = noteFor(byId.get(l.partId), l.how, l.optionId, l.note);
      const { note: _engineNote, ...rest } = l;
      return { ...rest, label: asName(l.label), ...(note ? { note } : {}) };
    }),
  };
}

export interface Summary {
  total: number;
  /** cents under (negative) or over (positive) the budget; undefined = no budget. */
  overBudget?: number;
  counts: Record<GetHow, number>;
  shared: number;
  heldBack: string[];
}

export function summarise(plan: Plan, budget: number | undefined): Summary {
  const counts: Record<GetHow, number> = { own: 0, buy: 0, make: 0, missing: 0 };
  for (const l of plan.manual.inTheBox) if (!(l.how === "buy" && l.cents === 0 && l.note?.startsWith("comes with"))) counts[l.how]++;
  return {
    total: plan.totalCents,
    ...(budget !== undefined ? { overBudget: plan.totalCents - budget } : {}),
    counts,
    shared: plan.sharedSavings,
    heldBack: plan.parts.filter((r) => r.status === "needsConfirm").map((r) => r.partId),
  };
}
