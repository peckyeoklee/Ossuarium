// Assemble: shopping list, shared materials counted once (rule i), totals, overage ranking (rule k), links.
import { packsFor, type Pack } from "./pack";
import type { Model, Part, PartResult, Plan, Price, Settings, ShoppingLine } from "./types";

export interface AssembleInput {
  parts: readonly Part[];
  results: PartResult[];
  settings: Settings;
  pack: Pick<Pack, "recipes" | "links">;
  price: (key: string) => Price | null;
  model: Model | "model unavailable";
  readerLabel?: "replayed";
}

export function assemble(input: AssembleInput): Omit<Plan, "verdict" | "manual"> {
  const { parts, results, settings, pack, price } = input;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const shopping: ShoppingLine[] = [];
  const need = new Map<string, number>(); // material id to total quantity over all kept recipes
  const needBy = new Map<string, string[]>();
  const contribution = new Map<string, number>();
  let perPart = 0; // sum of per-part costs, before sharing

  for (const r of results) {
    if (r.status !== "chosen" || r.coveredBy !== undefined) continue;
    const { option } = r;
    const times = option.covers?.length ? 1 : byId.get(r.partId)!.copies;
    const cost = option.cost! * times;
    perPart += cost;
    contribution.set(r.partId, cost);
    const label = byId.get(r.partId)!.label;
    if (option.kind === "purchase") {
      shopping.push({ key: `${r.partId}:${option.id}`, label: `${label} (${option.tier})`, qty: times, cents: cost, partIds: [r.partId, ...(option.covers ?? [])], price: option.price! });
    }
    for (const m of option.materials ?? []) {
      need.set(m.material, (need.get(m.material) ?? 0) + m.qty * times);
      needBy.set(m.material, [...(needBy.get(m.material) ?? []), r.partId]);
    }
  }
  for (const [material, qty] of need) {
    const recipe = pack.recipes![material]!;
    const unitPrice = price(material)!;
    const packs = packsFor(qty, recipe.packSize);
    shopping.push({ key: `material:${material}`, label: `${recipe.name}, ${packs} pack${packs === 1 ? "" : "s"}`, qty: packs, cents: packs * unitPrice.cents, partIds: needBy.get(material)!, price: unitPrice });
  }

  const totalCents = shopping.reduce((s, l) => s + l.cents, 0);
  const unpriced = results.filter((r) => r.status === "unpriced").length;
  const plan: Omit<Plan, "verdict" | "manual"> = { parts: results, shopping, totalCents, unpriced, sharedSavings: perPart - totalCents, links: [], model: input.model };
  if (input.readerLabel) plan.readerLabel = input.readerLabel;
  if (settings.budget === 0) plan.gap = results.reduce((s, r) => s + (r.status === "notFree" ? r.gapCents : 0), 0);
  if (settings.budget !== undefined && settings.budget > 0 && totalCents > settings.budget) {
    plan.overage = totalCents - settings.budget;
    plan.ranked = [...contribution].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([id]) => id);
  }
  const searches = [...shopping.map((l) => l.label), ...results.filter((r) => r.status === "unpriced").map((r) => byId.get(r.partId)!.label)];
  plan.links = searches.flatMap((label) => pack.links({ label }));
  return plan;
}
