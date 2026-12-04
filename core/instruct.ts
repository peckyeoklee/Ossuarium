// Instruct: turns the decided plan and the model into a flat-pack manual. Generic: no domain words, no UI.
// Design: .kiro/specs/instruct/design.md. Held-back parts are transparent (their included children attach to the
// nearest included ancestor). Order: root first, depth first, siblings by pack category order then part id.
import { PackError, type Pack } from "./pack";
import type { BoxLine, GetHow, Manual, ManualStep, Model, Option, Part, PartResult, ShoppingLine, Solid } from "./types";

export interface InstructInput {
  /** the effective parts (needsConfirm already resolved by Confirm). */
  parts: readonly Part[];
  results: readonly PartResult[];
  model: Model | "model unavailable";
  pack: Pick<Pack, "name" | "categories" | "instruct">;
  /** Assemble's shopping list, passed through unchanged as `materials`. */
  shopping: ShoppingLine[];
}

const HOW: Record<Option["kind"], GetHow> = { free: "own", purchase: "buy", recipe: "make" };
const TEXT: Record<Exclude<GetHow, "missing">, string> = {
  own: "Use the one you already have.",
  buy: "Buy it ready-made (see In the box).",
  make: "Make it from the materials list.",
};

/** Simple English plural: s/x/ch/sh take "es", consonant + y takes "ies", else "s". */
export function plural(word: string): string {
  if (/(s|x|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

/** A label inside a sentence: first letter lowercased, unless the second letter is uppercase ("TV" stays). */
export function inText(label: string): string {
  const second = label.charAt(1);
  if (second !== "" && second !== second.toLowerCase()) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}

const round = (v: number): number => {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r; // normalise -0
};

function boxLine(part: Part, r: PartResult | undefined, byId: Map<string, Part>): BoxLine {
  const base = { partId: part.id, label: part.label, copies: part.copies };
  if (r?.status === "chosen") {
    const o = r.option;
    if (r.coveredBy !== undefined) {
      const owner = byId.get(r.coveredBy)?.label ?? r.coveredBy;
      return { ...base, how: HOW[o.kind], cents: 0, optionId: o.id, note: `comes with ${inText(owner)}` };
    }
    const cents = o.cost === null ? null : o.cost * (o.covers?.length ? 1 : part.copies);
    return { ...base, how: HOW[o.kind], cents, optionId: o.id, note: o.tier };
  }
  const note = r?.status === "blocked" ? `needs skill ${r.lowestSkillNeeded}` : r?.status === "notFree" ? "not free" : "no price found";
  return { ...base, how: "missing", cents: null, note };
}

function explode(model: Model, onto: string | null, ids: string[]): [number, number, number] {
  const hs = model.solids.filter((s) => ids.includes(s.partId));
  if (onto === null || hs.length === 0) return [0, 0, 0];
  const mean = [0, 1, 2].map((i) => hs.reduce((sum, s) => sum + s.center[i]!, 0) / hs.length);
  const from = model.solids.find((s) => s.partId === onto && s.copy === 0)?.center ?? mean;
  const v = mean.map((m, i) => m - from[i]!);
  const len = Math.hypot(v[0]!, v[1]!, v[2]!);
  const dir = len > 1e-9 ? v.map((x) => x / len) : [0, 1, 0];
  const mag = 0.6 * Math.max(...hs.flatMap((s) => s.size));
  return [round(dir[0]! * mag), round(dir[1]! * mag), round(dir[2]! * mag)];
}

export function instruct(input: InstructInput): Manual {
  const { parts, model, pack } = input;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const resultOf = new Map(input.results.map((r) => [r.partId, r]));
  const included = parts.filter((p) => !p.needsConfirm);
  const isIn = new Set(included.map((p) => p.id));
  const lines = new Map(included.map((p) => [p.id, boxLine(p, resultOf.get(p.id), byId)]));

  // transparency: an included part attaches to its nearest included ancestor (null if none)
  const ontoOf = (p: Part): string | null => {
    let at = p.parent;
    for (let guard = 0; at !== null && !isIn.has(at) && guard <= parts.length; guard++) at = byId.get(at)?.parent ?? null;
    return at !== null && isIn.has(at) ? at : null;
  };
  const kids = new Map<string | null, Part[]>();
  for (const p of included) kids.set(ontoOf(p), [...(kids.get(ontoOf(p)) ?? []), p]);
  const catOrder = Object.keys(pack.categories);
  const rank = (p: Part) => (catOrder.includes(p.category) ? catOrder.indexOf(p.category) : catOrder.length);
  const byOrder = (a: Part, b: Part) => rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  const groups: { onto: string | null; members: Part[] }[] = [];
  const walk = (at: string | null): void => {
    const mine: Part[][] = [];
    for (const p of [...(kids.get(at) ?? [])].sort(byOrder)) {
      const last = mine[mine.length - 1];
      const head = last?.[0];
      if (head && head.category === p.category && lines.get(head.id)!.how === lines.get(p.id)!.how) last.push(p);
      else mine.push([p]);
    }
    for (const members of mine) groups.push({ onto: at, members });
    for (const members of mine) for (const p of members) walk(p.id);
  };
  walk(null);

  const built = new Set<string>();
  const steps: ManualStep[] = groups.map(({ onto, members }, i) => {
    const first = members[0]!;
    const how = lines.get(first.id)!.how;
    const partIds = members.map((p) => p.id);
    const copies = members.reduce((s, p) => s + p.copies, 0);
    const parent = onto === null ? null : byId.get(onto)!;
    const what = members.length === 1 && copies === 1 ? inText(first.label) : `${copies} ${inText(plural(pack.categories[first.category]?.label ?? first.category))}`;
    const genericTitle = parent ? `Attach the ${what} to the ${inText(parent.label)}` : `${i === 0 ? "Start with" : "Add"} the ${what}`;
    let title = genericTitle;
    let text = how === "missing" ? `Not in the box yet: ${lines.get(first.id)!.note}.` : TEXT[how];
    let tips: string[] = [];
    if (pack.instruct) {
      const r = resultOf.get(first.id);
      const chosen = r?.status === "chosen" ? r.option : null;
      const out = pack.instruct(first, chosen, { parent, siblings: members.slice(1) });
      if (typeof out?.text !== "string" || out.text.trim() === "") throw new PackError("instruct", `returned no text for part "${first.id}"`);
      if (typeof out.title === "string" && out.title.trim() !== "") title = out.title;
      text = out.text;
      tips = [...(out.tips ?? [])];
    }
    partIds.forEach((id) => built.add(id));
    const solids: Solid[] = model === "model unavailable" ? [] : model.solids.filter((s) => built.has(s.partId));
    const explodeBy: [number, number, number] = model === "model unavailable" ? [0, 0, 0] : explode(model, onto, partIds);
    return { n: i + 1, partIds, onto, title, text, tips, how, scene: { solids, highlight: [...partIds], explode: explodeBy } };
  });

  const root = parts.find((p) => p.parent === null);
  return {
    title: root && isIn.has(root.id) ? root.label : pack.name,
    inTheBox: steps.flatMap((s) => s.partIds.map((id) => lines.get(id)!)),
    materials: input.shopping,
    steps,
  };
}
