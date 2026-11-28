import type { JudgeContext, Objective } from "../../core/pack";
import type { Excluded, Judged, Option, Part } from "../../core/types";
import { catalogue, CURRENCY, lineCost } from "./catalogue";
import { genericRecipes, OWN_MINUTES, recipes, type Way } from "./recipes";
import { taxonomy } from "./taxonomy";
import type { CostumeAttrs, CostumeSettings, Found, MaterialLine, Payload, Tier } from "./types";

export const NO_PRICE = "no price found";
export const ARRIVES_LATE = "arrives after the event";
export const WANTED = "you asked to";

export const objective: Objective = {
  label: "Cost",
  unit: "cents",
  format: (cents) => `$${(cents / 100).toFixed(2)}`,
};

type Priced = { ok: true; lines: MaterialLine[]; deliveryDays: number } | { ok: false; missing: string[] };

function price(materials: readonly { id: string; qty: number }[]): Priced {
  const missing = materials.filter((x) => !catalogue.has(x.id)).map((x) => x.id);
  if (missing.length > 0) return { ok: false, missing };
  const lines = materials.map(({ id, qty }): MaterialLine => {
    const material = catalogue.get(id)!;
    return { materialId: id, name: material.name, qty, unit: material.unit, cost: lineCost(material, qty), listing: material.listing };
  });
  const deliveryDays = Math.max(0, ...materials.map(({ id }) => catalogue.get(id)!.deliveryDays));
  return { ok: true, lines, deliveryDays };
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Puts the part's own name into a generic way's words. */
function named(way: Way, label: string): Way {
  const fill = (s: string) => s.replace(/\{label\}/g, lower(label));
  const first = way.label.startsWith("{label}") ? label : null;
  return { ...way, label: first ? way.label.replace("{label}", first) : fill(way.label), steps: way.steps.map(fill) };
}

/** The live listing that prices a `buy` option, when one was found in the plan's currency. */
export const liveListing = (part: Part<CostumeAttrs>): Found | null => {
  const f = part.attrs.found?.[0];
  return f && f.currency === CURRENCY ? f : null;
};

/** A `buy` option priced from a live listing. Delivery time is not in the listing, so the catalogue's estimate stays. */
function liveBuy(part: Part<CostumeAttrs>, way: Way, f: Found): { option: Option<Tier, Payload>; reason: string | null } {
  const estimate = Math.max(0, ...way.materials.map(({ id }) => catalogue.get(id)?.deliveryDays ?? 0));
  const line: MaterialLine = {
    materialId: `live:${part.id}`,
    name: f.title,
    qty: 1,
    unit: "item",
    cost: f.amount,
    listing: { kind: "live", source: f.store, url: f.url, currency: f.currency, capturedAt: f.capturedAt, placeholder: false },
  };
  const option: Option<Tier, Payload> = {
    id: way.id,
    partId: part.id,
    tier: "buy",
    label: way.label,
    cost: f.amount,
    minutes: way.minutes,
    skill: way.skill,
    steps: [`${part.label}: order "${f.title}" from ${f.store} and try it on`],
    payload: { materials: [line], deliveryDays: estimate },
  };
  return { option, reason: null };
}

function wayOption(part: Part<CostumeAttrs>, way: Way): { option: Option<Tier, Payload>; reason: string | null } {
  const live = way.tier === "buy" ? liveListing(part) : null;
  if (live) return liveBuy(part, way, live);
  const changeYours = way.tier === "modify" && part.attrs.owned === "needs-changes";
  const materials = changeYours || !way.base ? way.materials : [way.base, ...way.materials];
  const priced = price(materials);
  const lines = priced.ok ? priced.lines : [];
  const option: Option<Tier, Payload> = {
    id: way.id,
    partId: part.id,
    tier: way.tier,
    label: changeYours ? `${way.label} (yours)` : way.label,
    cost: lines.reduce((s, l) => s + l.cost, 0),
    minutes: way.minutes,
    skill: way.skill,
    steps: way.steps.map((s) => `${part.label}: ${s}`),
    payload: { materials: lines, deliveryDays: priced.ok ? priced.deliveryDays : 0 },
  };
  return { option, reason: priced.ok ? null : NO_PRICE };
}

const ownOption = (part: Part<CostumeAttrs>): Option<Tier, Payload> => ({
  id: "own",
  partId: part.id,
  tier: "own",
  label: `Use your own ${lower(part.label)}`,
  cost: 0,
  minutes: OWN_MINUTES,
  skill: 1,
  steps: [`${part.label}: find yours and try it on`],
  payload: { materials: [], deliveryDays: 0 },
});

export async function judge(
  part: Part<CostumeAttrs>,
  settings: CostumeSettings,
  _ctx: JudgeContext<CostumeAttrs>,
): Promise<Judged<Tier, Payload>> {
  const allowed = new Set(taxonomy.find((c) => c.id === part.category)?.tiers ?? []);
  const recipe = recipes[part.attrs.item] ?? genericRecipes[part.category];
  const ways = (recipe?.ways ?? []).filter((w) => allowed.has(w.tier)).map((w) => named(w, part.label));
  const judged = ways.map((w) => wayOption(part, w));
  const late = (o: Option<Tier, Payload>) => o.payload.deliveryDays > settings.daysLeft;
  const withReasons = judged.map(({ option, reason }) => ({ option, reason: reason ?? (late(option) ? ARRIVES_LATE : null) }));
  const own = part.attrs.owned !== "no" && allowed.has("own") ? [ownOption(part)] : [];
  const excluded: Excluded<Tier, Payload>[] = withReasons.flatMap(({ option, reason }) => (reason ? [{ option, reason }] : []));
  const options = [...withReasons.filter((j) => j.reason === null).map((j) => j.option), ...own];
  const want = part.attrs.want;
  if (!want || !options.some((o) => o.tier === want)) return { options, excluded };
  const passed = options.filter((o) => o.tier !== want).map((option) => ({ option, reason: `${WANTED} ${want}` }));
  return { options: options.filter((o) => o.tier === want), excluded: [...excluded, ...passed] };
}
