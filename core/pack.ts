// The pack contract (one table: .kiro/specs/skeleton/design.md) and definePack.
import {
  assertCents,
  assertPrice,
  formatDollars,
  isSkill,
  type Excluded,
  type Link,
  type MaterialNeed,
  type Objective,
  type Option,
  type Part,
  type Plan,
  type Price,
  type RawOption,
  type Recipe,
  type Settings,
  type Shapes,
  type ShoppingLine,
  type Skill,
  type Solid,
} from "./types";
import { primitiveArea, primitiveVolume } from "./shapes";
import { confirmAllReader, type Reader } from "./vision";

export type Kind = "purchase" | "recipe" | "free";

export interface OptionCtx {
  /** injected by the app; a pack never fetches. null = no price found. */
  price(key: string): Price | null;
  settings: Settings;
  parent: Part | null;
  children: Part[];
  /** solid of the first copy of this part, or null (no model, or shape null). */
  solid: Solid | null;
}

export interface Sample {
  id: string;
  name: string;
  picture: unknown;
  /** a recorded reading of the picture: parts with confidences. */
  reading: Part[];
  /** seeded prices, key to price. */
  prices: Record<string, Price>;
}

export interface JudgeResult {
  kept: Option[];
  excluded: Excluded[];
}
export type Judge = (options: Option[], settings: Settings) => JudgeResult;

/** Typed extension point only: designed, not built. */
export interface SubPlanRef {
  packId: string;
  category: string;
}

export interface PackInput {
  id: string;
  name: string;
  categories: Record<string, { label: string; kinds: Kind[] }>;
  shapes: Shapes;
  skillScale: Record<Skill, { label: string; example: string }>;
  options(part: Part, ctx: OptionCtx): RawOption[];
  verdict(plan: Plan): string;
  samples: Sample[];
  objective?: Partial<Objective>;
  theme?: Record<string, string>;
  judge?: Judge;
  reader?: Reader;
  recipes?: Record<string, Recipe>;
  links?: (line: Pick<ShoppingLine, "label">) => Link[];
  realise?: (part: Part, solid: Solid) => Solid;
  subPlans?: SubPlanRef[];
  /** Instruct hook: one step's wording, called with the step's first part. Text must be non-empty. */
  instruct?(part: Part, chosen: Option | null, ctx: InstructCtx): InstructText;
}

export interface InstructCtx {
  /** the part this step attaches to (nearest included ancestor); null for the first step. */
  parent: Part | null;
  /** the other parts added in the same step. */
  siblings: Part[];
}
export interface InstructText {
  title?: string;
  text: string;
  tips?: string[];
}

export interface Pack extends PackInput {
  objective: Objective;
  judge: Judge;
  reader: Reader;
  links: (line: Pick<ShoppingLine, "label">) => Link[];
}

export const defaultObjective: Objective = { unit: "cents", format: formatDollars, compare: (a, b) => a - b };

/** Hides options above the user's skill and excludes null prices. */
export const defaultJudge: Judge = (options, settings) => {
  const kept: Option[] = [];
  const excluded: Excluded[] = [];
  for (const option of options) {
    if (option.skill > settings.skill) excluded.push({ option, reason: `needs skill ${option.skill}` });
    else if (option.cost === null) excluded.push({ option, reason: "no price found" });
    else kept.push(option);
  }
  return { kept, excluded };
};

/** Plain search link, no price. The shop is named in plain text. */
export const defaultLinks = (line: Pick<ShoppingLine, "label">): Link[] => [
  { label: `search on the web: ${line.label}`, url: `https://duckduckgo.com/?q=${encodeURIComponent(line.label)}` },
];

export class PackError extends Error {
  constructor(
    readonly field: string,
    detail: string,
  ) {
    super(`pack.${field}: ${detail}`);
    this.name = "PackError";
  }
}

/** Packs to buy for a quantity (a tiny epsilon guards float noise). */
export const packsFor = (qty: number, packSize: number): number => Math.ceil(qty / packSize - 1e-9);

/** Surface area (mm²) or volume (mm³) of the solid's primitive (a box: its six faces; formulas in core/shapes.ts). */
export function measure(solid: Solid, per: "area" | "volume"): number {
  return per === "volume" ? primitiveVolume(solid) : primitiveArea(solid);
}

/** Checks one option from a pack: evidence on every price, cost equal to price.cents (R9.2, R9.4). */
export function validateRaw(raw: RawOption, where: string, recipes?: Record<string, Recipe>): void {
  const f = (name: string) => `${where} option "${raw.id}" ${name}`;
  if (typeof raw.id !== "string" || raw.id === "") throw new PackError(where, "an option has no id");
  if (!["purchase", "recipe", "free"].includes(raw.kind)) throw new PackError(f("kind"), `${String(raw.kind)} is not purchase, recipe or free`);
  if (!isSkill(raw.skill)) throw new PackError(f("skill"), `${String(raw.skill)} is not 1 to 5`);
  if (raw.cost !== undefined && raw.cost !== null) assertCents(raw.cost, f("cost"));
  if (raw.price) {
    assertPrice(raw.price, f("price"));
    if (raw.cost === null || raw.cost === undefined) throw new PackError(f("cost"), "a price needs a cost equal to price.cents");
    if (raw.cost !== raw.price.cents) throw new PackError(f("cost"), `${raw.cost} does not equal price.cents ${raw.price.cents}`);
  }
  if (raw.kind === "purchase" && raw.cost !== null && raw.cost !== undefined && !raw.price) {
    throw new PackError(f("price"), "a priced purchase needs a price with source and date");
  }
  if (raw.kind === "purchase" && raw.cost === undefined) throw new PackError(f("cost"), "set a number, or null for no price found");
  if (raw.cost === null && raw.price) throw new PackError(f("price"), "must be absent when cost is null");
  if (raw.kind === "free" && raw.cost !== undefined && raw.cost !== 0) throw new PackError(f("cost"), "a free option costs 0");
  if (raw.kind === "recipe") {
    if (!raw.materials?.length) throw new PackError(f("materials"), "a recipe lists the material ids it needs");
    if (!recipes) throw new PackError("recipes", `required because option "${raw.id}" is a recipe`);
    for (const m of raw.materials) if (!recipes[m]) throw new PackError("recipes", `has no material "${m}" (option "${raw.id}")`);
  }
}

/** Turns a pack's raw options into engine options: fills recipe quantities from the solid and standalone cost. */
export function resolveOptions(pack: Pick<Pack, "recipes">, part: Part, ctx: OptionCtx, raws: RawOption[]): Option[] {
  return raws.map((raw) => {
    validateRaw(raw, `part "${part.id}"`, pack.recipes);
    const base = { id: raw.id, partId: part.id, kind: raw.kind, tier: raw.tier, skill: raw.skill, ...(raw.covers ? { covers: raw.covers } : {}) };
    if (raw.kind === "free") return { ...base, cost: 0 };
    if (raw.kind === "purchase") return { ...base, cost: raw.cost ?? null, ...(raw.price ? { price: raw.price } : {}) };
    const materials: MaterialNeed[] = [];
    let cost: number | null = 0;
    for (const id of raw.materials ?? []) {
      const recipe = pack.recipes![id]!;
      const price = ctx.price(id);
      if (!ctx.solid) cost = null;
      const qty = ctx.solid ? measure(ctx.solid, recipe.per) * recipe.factor : 0;
      materials.push({ material: id, qty });
      if (cost !== null) cost = price ? cost + packsFor(qty, recipe.packSize) * price.cents : null;
    }
    return { ...base, cost, materials };
  });
}

const need = (cond: unknown, field: string, detail: string): void => {
  if (!cond) throw new PackError(field, detail);
};

export function definePack(input: PackInput): Pack {
  need(typeof input.id === "string" && input.id !== "", "id", "required");
  need(typeof input.name === "string" && input.name !== "", "name", "required");
  need(input.categories && Object.keys(input.categories).length > 0, "categories", "required, with allowed kinds");
  need(input.shapes && typeof input.shapes === "object", "shapes", "required (category to shape prior)");
  for (const c of Object.keys(input.categories)) need(c in input.shapes, "shapes", `has no prior for category "${c}" (use null for no solid)`);
  for (const s of [1, 2, 3, 4, 5] as const) need(input.skillScale?.[s]?.label && input.skillScale[s].example, "skillScale", `level ${s} needs a label and an example`);
  need(typeof input.options === "function", "options", "required: options(part, ctx)");
  need(typeof input.verdict === "function", "verdict", "required: verdict(plan)");
  need(Array.isArray(input.samples) && input.samples.length > 0, "samples", "required, at least one");
  for (const k of ["judge", "reader", "links", "realise", "instruct"] as const) need(input[k] === undefined || typeof input[k] === "function", k, "must be a function");
  const objective: Objective = { ...defaultObjective, ...input.objective };
  const pack: Pack = {
    ...input,
    objective,
    judge: input.judge ?? defaultJudge,
    reader: input.reader ?? confirmAllReader,
    links: input.links ?? defaultLinks,
  };
  // Run options() over every sample part: catches priced options without evidence and cost/price mismatches.
  for (const sample of input.samples) {
    const settings: Settings = { skill: 5, heightMm: 300 };
    for (const part of sample.reading) {
      need(part.category in input.categories, "categories", `sample "${sample.id}" part "${part.id}" uses unknown category "${part.category}"`);
      const ctx: OptionCtx = {
        price: (key) => sample.prices[key] ?? null,
        settings,
        parent: sample.reading.find((p) => p.id === part.parent) ?? null,
        children: sample.reading.filter((p) => p.parent === part.id),
        solid: null,
      };
      const raws = input.options(part, ctx);
      need(raws.length >= 1, "options", `returned no option for part "${part.id}" in sample "${sample.id}"`);
      for (const raw of raws) {
        validateRaw(raw, `sample "${sample.id}" part "${part.id}"`, input.recipes);
        need(input.categories[part.category]!.kinds.includes(raw.kind), "categories", `"${part.category}" does not allow kind ${raw.kind} (option "${raw.id}")`);
      }
    }
  }
  return pack;
}
