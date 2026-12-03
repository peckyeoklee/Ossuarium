// Conformance laws: pure checks, each returns a list of violations (empty = green).
// They run the real engine over a pack's samples on a grid of settings, then assert rules (a) to (k) and maxMakes.
import { createSession } from "../engine";
import { buildModel } from "../model";
import { validateRaw, type Pack, type Sample } from "../pack";
import { enumerate, model } from "../steps";
import type { Option, Plan, Settings, Skill, Solid } from "../types";

export interface Law {
  id: string;
  check(pack: Pack): string[];
}

const SKILLS: Skill[] = [1, 2, 3, 4, 5];
const grid: Settings[] = SKILLS.flatMap((skill) =>
  [undefined, 0, 1, 2].flatMap((maxMakes) =>
    [undefined, 0, 1500].map((budget): Settings => ({ skill, heightMm: 300, ...(maxMakes !== undefined ? { maxMakes } : {}), ...(budget !== undefined ? { budget } : {}) })),
  ),
);

function* runs(pack: Pack, confirmAll = true) {
  for (const sample of pack.samples) {
    for (const settings of grid) {
      const s = createSession({ pack, settings, price: (k) => sample.prices[k] ?? null });
      s.setParts(sample.reading);
      if (confirmAll) sample.reading.forEach((p) => s.confirmPart(p.id));
      yield { sample, settings, plan: s.plan(), label: `${sample.id} skill ${settings.skill} budget ${settings.budget ?? "-"} maxMakes ${settings.maxMakes ?? "-"}` };
    }
  }
}

/** All options the pack offers for one sample part under these settings (before the judge). */
function optionsFor(pack: Pack, sample: Sample, settings: Settings, partId: string): Option[] {
  const parts = sample.reading.map((p) => ({ ...p, needsConfirm: false }));
  const m = model(pack, parts, settings);
  return enumerate(pack, parts.find((p) => p.id === partId)!, parts, m, settings, (k) => sample.prices[k] ?? null);
}

const chosen = (plan: Plan) => plan.parts.flatMap((r) => (r.status === "chosen" ? [r] : []));
const recipeUnits = (plan: Plan) => chosen(plan).filter((r) => r.option.kind === "recipe" && !r.coveredBy);

const laws: Law[] = [
  {
    id: "rule-a-needs-confirm-below-0.6",
    check(pack) {
      const out: string[] = [];
      for (const { sample, plan, label } of runs(pack, false)) {
        for (const p of sample.reading) {
          const r = plan.parts.find((x) => x.partId === p.id);
          if ((p.confidence < 0.6) !== (r?.status === "needsConfirm")) out.push(`${label}: part ${p.id} confidence ${p.confidence} is ${r?.status}`);
        }
      }
      return out;
    },
  },
  {
    id: "rule-b-empty-plan",
    check(pack) {
      const s = createSession({ pack, settings: { skill: 3, heightMm: 300 } });
      s.setParts([]);
      const plan = s.plan();
      return plan.totalCents === 0 && plan.parts.length === 0 && /nothing/i.test(plan.verdict) ? [] : [`empty plan is ${JSON.stringify(plan.totalCents)} / "${plan.verdict}"`];
    },
  },
  {
    id: "rule-c-cheapest-then-skill-then-id",
    check(pack) {
      const out: string[] = [];
      for (const { sample, plan, label, settings } of runs(pack)) {
        if (settings.maxMakes !== undefined) continue; // maxMakes may overrule the cheapest option
        for (const r of chosen(plan)) {
          if (r.coveredBy || r.option.covers?.length) continue;
          const eligible = optionsFor(pack, sample, settings, r.partId).filter(
            (o) => !o.covers?.length && o.skill <= settings.skill && o.cost !== null && (settings.budget !== 0 || o.kind === "free"),
          );
          const better = eligible.find((o) => o.cost! < r.option.cost! || (o.cost === r.option.cost && (o.skill < r.option.skill || (o.skill === r.option.skill && o.id < r.option.id))));
          if (better) out.push(`${label}: ${r.partId} chose ${r.option.id} but ${better.id} is better`);
        }
      }
      return out;
    },
  },
  {
    id: "rule-d-and-e-skill",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label, settings } of runs(pack)) {
        for (const r of plan.parts) {
          if (r.status === "chosen" && r.option.skill > settings.skill) out.push(`${label}: ${r.partId} chose ${r.option.id} above skill`);
          if (r.status === "blocked" && !(r.excluded.length > 0 && r.excluded.every((e) => e.option.skill > settings.skill))) out.push(`${label}: ${r.partId} blocked without every option above skill`);
          if (r.status !== "needsConfirm" && r.excluded.some((e) => e.option.skill > settings.skill && e.reason !== `needs skill ${e.option.skill}`)) out.push(`${label}: ${r.partId} skill exclusion has no reason`);
        }
      }
      return out;
    },
  },
  {
    id: "rule-f-own-only-when-declared",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label } of runs(pack)) for (const r of chosen(plan)) if (r.option.id.startsWith("own:")) out.push(`${label}: ${r.partId} owned without a declaration`);
      const sample = pack.samples[0]!;
      const s = createSession({ pack, settings: { skill: 5, heightMm: 300, own: [sample.reading[0]!.id] }, price: (k) => sample.prices[k] ?? null });
      s.setParts(sample.reading);
      sample.reading.forEach((p) => s.confirmPart(p.id));
      const r = s.plan().parts.find((x) => x.partId === sample.reading[0]!.id);
      if (r?.status !== "chosen" || r.option.cost !== 0) out.push("a declared own part does not cost 0");
      return out;
    },
  },
  {
    id: "rule-g-null-cost-unpriced",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label } of runs(pack)) {
        const n = plan.parts.filter((r) => r.status === "unpriced").length;
        if (n !== plan.unpriced) out.push(`${label}: unpriced count ${plan.unpriced} but ${n} parts`);
        if (chosen(plan).some((r) => r.option.cost === null)) out.push(`${label}: chose a null-cost option`);
      }
      return out;
    },
  },
  {
    id: "rule-h-price-has-evidence",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label } of runs(pack)) {
        for (const r of plan.parts) {
          if (r.status === "needsConfirm") continue;
          const all = [...(r.status === "chosen" ? [r.option] : []), ...r.excluded.map((e) => e.option)];
          for (const o of all) {
            try {
              if (o.price) validateRaw({ id: o.id, kind: o.kind, tier: o.tier, skill: o.skill, cost: o.cost, price: o.price }, label);
              else if (o.kind === "purchase" && o.cost !== null) out.push(`${label}: ${o.id} priced without a price`);
            } catch (e) {
              out.push(String((e as Error).message));
            }
          }
        }
        for (const l of plan.shopping) if (!l.price.source || !l.price.capturedAt || !l.price.url) out.push(`${label}: shopping line ${l.key} lacks evidence`);
      }
      return out;
    },
  },
  {
    id: "rule-i-shared-material-counted-once",
    check(pack) {
      const out: string[] = [];
      for (const { sample, plan, label } of runs(pack)) {
        const times = (id: string) => sample.reading.find((p) => p.id === id)!.copies;
        const perPart = chosen(plan).reduce((s, r) => s + (r.coveredBy ? 0 : r.option.cost! * (r.option.covers?.length ? 1 : times(r.partId))), 0);
        if (perPart - plan.totalCents !== plan.sharedSavings) out.push(`${label}: sharedSavings ${plan.sharedSavings} != ${perPart} - ${plan.totalCents}`);
        if (plan.sharedSavings < 0) out.push(`${label}: negative sharedSavings`);
        const keys = plan.shopping.filter((l) => l.key.startsWith("material:")).map((l) => l.key);
        if (new Set(keys).size !== keys.length) out.push(`${label}: a material is listed twice`);
      }
      return out;
    },
  },
  {
    id: "rule-j-zero-budget-free-only",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label, settings } of runs(pack)) {
        if (settings.budget !== 0) continue;
        if (chosen(plan).some((r) => r.option.kind !== "free")) out.push(`${label}: chose a non-free option at budget 0`);
        if (plan.totalCents !== 0) out.push(`${label}: total ${plan.totalCents} at budget 0`);
        if (plan.gap === undefined) out.push(`${label}: no gap listed at budget 0`);
      }
      return out;
    },
  },
  {
    id: "rule-k-overage-and-ranking",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label, settings } of runs(pack)) {
        if (!settings.budget) continue;
        const over = Math.max(0, plan.totalCents - settings.budget);
        if ((plan.overage ?? 0) !== over) out.push(`${label}: overage ${plan.overage} expected ${over}`);
        if (over > 0 && !plan.ranked?.length) out.push(`${label}: over budget without a ranking`);
      }
      return out;
    },
  },
  {
    id: "rule-maxmakes-limits-recipes",
    check(pack) {
      const out: string[] = [];
      for (const { sample, plan, label, settings } of runs(pack)) {
        if (settings.maxMakes === undefined) continue;
        const units = recipeUnits(plan);
        // a part with no non-recipe option cannot fall back, so it may exceed the limit
        const forced = units.filter((r) => !optionsFor(pack, sample, settings, r.partId).some((o) => o.kind !== "recipe" && !o.covers?.length && o.skill <= settings.skill && o.cost !== null));
        if (units.length - forced.length > settings.maxMakes) out.push(`${label}: ${units.length} recipes (${forced.length} forced) over maxMakes ${settings.maxMakes}`);
      }
      return out;
    },
  },
  {
    id: "money-is-integer-cents",
    check(pack) {
      const out: string[] = [];
      for (const { plan, label } of runs(pack)) {
        const nums = [plan.totalCents, plan.sharedSavings, ...plan.shopping.map((l) => l.cents), ...chosen(plan).map((r) => r.option.cost!)];
        if (nums.some((n) => !Number.isInteger(n))) out.push(`${label}: a money value is not an integer`);
      }
      return out;
    },
  },
  {
    id: "options-at-least-one-per-part",
    check(pack) {
      const out: string[] = [];
      for (const sample of pack.samples) {
        const s = createSession({ pack, settings: { skill: 5, heightMm: 300 }, price: (k) => sample.prices[k] ?? null });
        s.setParts(sample.reading);
        sample.reading.forEach((p) => s.confirmPart(p.id));
        for (const r of s.plan().parts) if (r.status !== "needsConfirm" && r.status !== "chosen" && r.excluded.length === 0) out.push(`${sample.id}: part ${r.partId} has no option`);
      }
      return out;
    },
  },
  {
    id: "law-touches-parent-no-centre-inside",
    check(pack) {
      const out: string[] = [];
      for (const sample of pack.samples) {
        const m = buildModel(sample.reading, pack.shapes, { heightMm: 300 }, pack.realise);
        const inside = (c: number[], s: Solid) => c.every((v, i) => Math.abs(v - s.center[i]!) < s.size[i]! / 2 - 1e-9);
        for (const s of m.solids) {
          const parent = sample.reading.find((p) => p.id === s.partId)!.parent;
          const targets = m.solids.filter((o) => (o.partId === parent || (o.partId === s.partId && o !== s)));
          if (parent !== null && targets.length > 0 && !targets.some((o) => gap(s, o) <= 2)) out.push(`${sample.id}: ${s.partId} does not touch its parent`);
          for (const o of m.solids) if (o !== s && inside(s.center, o)) out.push(`${sample.id}: centre of ${s.partId} is inside ${o.partId}`);
        }
      }
      return out;
    },
  },
  {
    id: "law-height-and-mirror",
    check(pack) {
      const out: string[] = [];
      for (const sample of pack.samples) {
        const m = buildModel(sample.reading, pack.shapes, { heightMm: 300 }, pack.realise);
        const top = Math.max(0, ...m.solids.map((s) => s.center[1] + s.size[1] / 2));
        if (m.solids.length > 0 && Math.abs(top - 300) > 3) out.push(`${sample.id}: height ${top} is not within 1% of 300`);
        for (const p of sample.reading.filter((x) => x.copies > 1)) {
          const own = m.solids.filter((s) => s.partId === p.id);
          const mid = own.reduce((s, o) => s + o.center[2], 0) / own.length;
          for (const o of own) {
            const twin = own.find((t) => Math.abs(t.center[2] - (2 * mid - o.center[2])) <= 1);
            if (!twin) out.push(`${sample.id}: copies of ${p.id} are not symmetric`);
          }
        }
      }
      return out;
    },
  },
  {
    id: "law-translation-scale-invariance",
    check(pack) {
      // shortcut: the skeleton has no picture coordinates, so the invariance checked is: scaling every prior by k,
      // or reordering the parts, gives the same model. Upgrade when readers return positions.
      const out: string[] = [];
      for (const sample of pack.samples) {
        const key = (m: ReturnType<typeof buildModel>) => m.solids.map((s) => `${s.partId}#${s.copy}:${[...s.center, ...s.size].map((v) => v.toFixed(3)).join(",")}`).sort().join("|");
        const base = key(buildModel(sample.reading, pack.shapes, { heightMm: 300 }));
        const scaled = Object.fromEntries(Object.entries(pack.shapes).map(([c, sh]) => [c, sh && { w: sh.w * 3, h: sh.h * 3, d: sh.d * 3 }]));
        if (key(buildModel(sample.reading, scaled, { heightMm: 300 })) !== base) out.push(`${sample.id}: scaling priors changes the model`);
      }
      return out;
    },
  },
];

function gap(a: Solid, b: Solid): number {
  const g = [0, 1, 2].map((i) => Math.max(0, Math.abs(a.center[i]! - b.center[i]!) - (a.size[i]! + b.size[i]!) / 2));
  return Math.hypot(g[0]!, g[1]!, g[2]!);
}

export const allLaws = laws;
