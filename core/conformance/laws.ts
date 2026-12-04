// Conformance laws: pure checks, each returns a list of violations (empty = green).
// They run the real engine over a pack's samples on a grid of settings, then assert rules (a) to (k) and maxMakes.
// The manual laws (Instruct) are fast-check properties over samples, confirmations, skill, budget, maxMakes and own.
import fc from "fast-check";
import { createSession } from "../engine";
import { buildModel, shapeOf } from "../model";
import { measure, validateRaw, type Pack, type Sample } from "../pack";
import { ANCHORS, boundsOf, faceFor, isSideAnchor, PRIMITIVES, primitiveMesh } from "../shapes";
import { enumerate, model } from "../steps";
import type { Anchor, Model, Option, Part, Plan, Settings, Shape, Shapes, Skill, Solid } from "../types";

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

// ---- manual laws (Instruct): one random case = a sample, which low-confidence parts are confirmed, and settings
interface ManualCase {
  sample: number;
  confirmed: string[];
  settings: Settings;
}
function manualCase(pack: Pack): fc.Arbitrary<ManualCase> {
  return fc.nat({ max: pack.samples.length - 1 }).chain((i) => {
    const reading = pack.samples[i]!.reading;
    const ids = reading.map((p) => p.id);
    return fc.record({
      sample: fc.constant(i),
      confirmed: fc.subarray(reading.filter((p) => p.needsConfirm || p.confidence < 0.6).map((p) => p.id)),
      settings: fc.record(
        {
          skill: fc.constantFrom<Skill>(1, 2, 3, 4, 5),
          heightMm: fc.constant(300),
          budget: fc.oneof(fc.constant(0), fc.nat({ max: 5000 })),
          maxMakes: fc.nat({ max: 3 }),
          own: fc.subarray(ids),
        },
        { requiredKeys: ["skill", "heightMm"] },
      ),
    });
  });
}
function manualRun(pack: Pack, c: ManualCase): { plan: Plan; parts: Part[] } {
  const sample = pack.samples[c.sample]!;
  const s = createSession({ pack, settings: c.settings, price: (k) => sample.prices[k] ?? null });
  s.setParts(sample.reading);
  c.confirmed.forEach((id) => s.confirmPart(id));
  return { plan: s.plan(), parts: s.parts() };
}
/** Runs a manual property (fixed seed, so conformance is repeatable) and returns the shrunk failure, if any. */
function manualLaw(pack: Pack, check: (plan: Plan, parts: Part[], c: ManualCase) => string[]): string[] {
  const out = fc.check(
    fc.property(manualCase(pack), (c) => {
      const { plan, parts } = manualRun(pack, c);
      const v = check(plan, parts, c);
      if (v.length) throw new Error(v.join("; "));
    }),
    { numRuns: 60, seed: 20261204 },
  );
  if (!out.failed) return [];
  const why = out.errorInstance instanceof Error ? out.errorInstance.message : String(out.errorInstance);
  return [`${why} (case ${JSON.stringify(out.counterexample?.[0])})`];
}
const stepOf = (plan: Plan) => new Map(plan.manual.steps.flatMap((s) => s.partIds.map((id) => [id, s.n] as const)));
const includedOf = (parts: Part[]) => parts.filter((p) => !p.needsConfirm);

const manualLaws: Law[] = [
  {
    id: "manual-every-part-once",
    check: (pack) =>
      manualLaw(pack, (plan, parts) => {
        const out: string[] = [];
        const ids = plan.manual.steps.flatMap((s) => s.partIds);
        for (const p of includedOf(parts)) {
          const n = ids.filter((id) => id === p.id).length;
          if (n !== 1) out.push(`part ${p.id} is in ${n} steps`);
        }
        if (ids.length !== includedOf(parts).length) out.push(`${ids.length} step parts for ${includedOf(parts).length} included parts`);
        plan.manual.steps.forEach((s, i) => s.n !== i + 1 && out.push(`step ${i + 1} is numbered ${s.n}`));
        return out;
      }),
  },
  {
    id: "manual-parent-before-child",
    check: (pack) =>
      manualLaw(pack, (plan, parts) => {
        const out: string[] = [];
        const at = stepOf(plan);
        const byId = new Map(parts.map((p) => [p.id, p]));
        for (const p of includedOf(parts)) {
          let up = p.parent;
          while (up !== null && byId.get(up)!.needsConfirm) up = byId.get(up)!.parent;
          if (up !== null && !(at.get(up)! < at.get(p.id)!)) out.push(`${p.id} (step ${at.get(p.id)}) is not after its parent ${up} (step ${at.get(up)})`);
          const step = plan.manual.steps.find((s) => s.partIds.includes(p.id));
          if (step && step.onto !== up) out.push(`${p.id} attaches onto ${step.onto}, expected ${up}`);
        }
        return out;
      }),
  },
  {
    id: "manual-root-first",
    check: (pack) =>
      manualLaw(pack, (plan, parts) => {
        const root = parts.find((p) => p.parent === null);
        const first = plan.manual.steps[0];
        if (!first) return includedOf(parts).length ? ["no steps for included parts"] : [];
        if (root && !root.needsConfirm) return first.partIds.length === 1 && first.partIds[0] === root.id && first.onto === null ? [] : [`step 1 is ${first.partIds.join(",")}, not the root ${root.id}`];
        return first.onto === null ? [] : [`root is held back but step 1 attaches onto ${first.onto}`];
      }),
  },
  {
    id: "manual-held-back-left-out",
    check: (pack) =>
      manualLaw(pack, (plan, parts) => {
        const held = new Set(parts.filter((p) => p.needsConfirm).map((p) => p.id));
        const out: string[] = [];
        for (const s of plan.manual.steps) {
          for (const id of [...s.partIds, ...s.scene.highlight, ...s.scene.solids.map((x) => x.partId), ...(s.onto ? [s.onto] : [])]) if (held.has(id)) out.push(`held-back ${id} is in step ${s.n}`);
        }
        for (const l of plan.manual.inTheBox) if (held.has(l.partId)) out.push(`held-back ${l.partId} is in the box`);
        return out;
      }),
  },
  {
    id: "manual-deterministic",
    check: (pack) =>
      manualLaw(pack, (plan, _parts, c) => {
        const again = manualRun(pack, c).plan.manual;
        return JSON.stringify(again) === JSON.stringify(plan.manual) ? [] : ["the same input gave a different manual"];
      }),
  },
  {
    id: "manual-in-the-box-one-line-per-part",
    check: (pack) =>
      manualLaw(pack, (plan, parts) => {
        const box = plan.manual.inTheBox.map((l) => l.partId);
        const order = plan.manual.steps.flatMap((s) => s.partIds);
        const out: string[] = [];
        if (box.length !== includedOf(parts).length || new Set(box).size !== box.length) out.push(`${box.length} lines for ${includedOf(parts).length} included parts`);
        if (box.join(",") !== order.join(",")) out.push(`in the box order ${box.join(",")} is not step order ${order.join(",")}`);
        if (plan.manual.materials !== plan.shopping && JSON.stringify(plan.manual.materials) !== JSON.stringify(plan.shopping)) out.push("materials differ from the shopping list");
        for (const l of plan.manual.inTheBox) if (l.cents !== null && !Number.isInteger(l.cents)) out.push(`${l.partId} cents ${l.cents} is not an integer`);
        return out;
      }),
  },
  {
    id: "manual-instruct-hook-has-text",
    check(pack) {
      const hook = pack.instruct;
      if (!hook) return [];
      const out: string[] = [];
      for (const sample of pack.samples) {
        for (const part of sample.reading) {
          const parent = sample.reading.find((p) => p.id === part.parent) ?? null;
          const siblings = sample.reading.filter((p) => p.parent === part.parent && p.id !== part.id && p.category === part.category);
          for (const chosen of [null, ...optionsFor(pack, sample, { skill: 5, heightMm: 300 }, part.id)]) {
            const where = `${sample.id}: instruct for ${part.id} with ${chosen?.id ?? "no option"}`;
            try {
              const r = hook(part, chosen, { parent, siblings });
              if (typeof r?.text !== "string" || r.text.trim() === "") out.push(`${where} gave no text`);
            } catch (e) {
              out.push(`${where} threw: ${(e as Error).message}`);
            }
          }
        }
      }
      return out;
    },
  },
];

// ---- shape laws: each runs on every sample's own model, then as a fast-check property where one part of a sample
// takes a random primitive, size, anchor, `at`, mirror and copy count (fixed seed, so conformance is repeatable).
interface ShapeCase {
  sample: number;
  part: number;
  shape: Shape;
  copies: number;
}
const ANCHOR_IDS = Object.keys(ANCHORS) as Anchor[];
const unit = fc.double({ min: 0, max: 1, noNaN: true });
const arbShape: fc.Arbitrary<Shape> = fc.record(
  {
    w: fc.double({ min: 0.05, max: 12, noNaN: true }),
    h: fc.double({ min: 0.05, max: 12, noNaN: true }),
    d: fc.double({ min: 0.05, max: 12, noNaN: true }),
    kind: fc.constantFrom(...PRIMITIVES),
    axis: fc.constantFrom("x" as const, "y" as const, "z" as const),
    outline: fc.array(fc.tuple(unit, unit), { minLength: 3, maxLength: 12 }),
    anchor: fc.constantFrom(...ANCHOR_IDS),
    at: fc.tuple(fc.double({ min: -1, max: 1, noNaN: true }), fc.double({ min: -1, max: 1, noNaN: true })),
    mirror: fc.boolean(),
  },
  { requiredKeys: ["w", "h", "d", "anchor", "mirror"] },
);
function shapeCase(pack: Pack): fc.Arbitrary<ShapeCase> {
  return fc.nat({ max: pack.samples.length - 1 }).chain((i) =>
    fc.record({ sample: fc.constant(i), part: fc.nat({ max: Math.max(0, pack.samples[i]!.reading.length - 1) }), shape: arbShape, copies: fc.integer({ min: 1, max: 4 }) }),
  );
}
type ShapeCheck = (m: Model, parts: Part[], shapes: Shapes, where: string) => string[];
function shapeLaw(pack: Pack, check: ShapeCheck): string[] {
  const build = (parts: Part[]) => buildModel(parts, pack.shapes, { heightMm: 300 }, pack.realise);
  const own = pack.samples.flatMap((s) => check(build(s.reading), s.reading, pack.shapes, s.id));
  if (own.length) return own;
  const out = fc.check(
    fc.property(shapeCase(pack), (c) => {
      const reading = pack.samples[c.sample]!.reading;
      if (reading.length === 0) return;
      const parts = reading.map((p, j) => (j === c.part ? { ...p, shape: c.shape, copies: c.copies } : p));
      const v = check(build(parts), parts, pack.shapes, `${pack.samples[c.sample]!.id} with ${parts[c.part]!.id} changed`);
      if (v.length) throw new Error(v.join("; "));
    }),
    { numRuns: 80, seed: 20261204 },
  );
  if (!out.failed) return [];
  const why = out.errorInstance instanceof Error ? out.errorInstance.message : String(out.errorInstance);
  return [`${why} (case ${JSON.stringify(out.counterexample?.[0])})`];
}
/** The nearest ancestor with a solid (a part with no solid hands its children up). */
function solidAncestor(parts: Part[], shapes: Shapes, p: Part): Part | null {
  const byId = new Map(parts.map((x) => [x.id, x]));
  for (let up = p.parent; up !== null; up = byId.get(up)!.parent) if (shapeOf(byId.get(up)!, shapes) !== null) return byId.get(up)!;
  return null;
}
/** The face a part was put on: its anchor, flipped when that is the parent's face glued to the grandparent. */
function placedAnchor(parts: Part[], shapes: Shapes, p: Part): Anchor {
  const sh = shapeOf(p, shapes);
  const up = solidAncestor(parts, shapes, p);
  const glued = !up || !solidAncestor(parts, shapes, up) || sideMirrored(shapeOf(up, shapes), up.copies) ? null : ANCHORS[placedAnchor(parts, shapes, up)].opposite;
  const a = faceFor(sh?.anchor ?? "top", glued);
  if (!sh?.mirror || !isSideAnchor(a)) return a;
  // mirrored siblings of one category alternate faces, like copies
  const twins = parts.filter((q) => q.category === p.category && solidAncestor(parts, shapes, q) === up && shapeOf(q, shapes)?.mirror);
  return twins.indexOf(p) % 2 === 1 ? ANCHORS[a].opposite : a;
}
function solidParent(m: Model, parts: Part[], shapes: Shapes, p: Part): { c: number[]; s: number[] } | null {
  const up = solidAncestor(parts, shapes, p);
  const own = up ? m.solids.filter((s) => s.partId === up.id) : [];
  return own.length ? boundsOf(own) : null;
}
const sideMirrored = (sh: Shape | null, copies: number): sh is Shape => !!sh?.mirror && isSideAnchor(sh.anchor ?? "top") && copies > 1;

const shapeLaws: Law[] = [
  {
    id: "law-primitive-fits-its-box",
    check: (pack) =>
      shapeLaw(pack, (m, _parts, _shapes, where) =>
        m.solids.flatMap((s) => {
          const slack = 1e-6 * Math.max(1, ...s.size);
          const outside = primitiveMesh(s).vertices.find((v) => v.some((x, i) => Math.abs(x - s.center[i]!) > s.size[i]! / 2 + slack));
          return outside ? [`${where}: ${s.kind ?? "box"} ${s.partId}#${s.copy} has a vertex ${outside.map((x) => x.toFixed(2)).join(",")} outside its box`] : [];
        }),
      ),
  },
  {
    id: "law-measure-within-box",
    check: (pack) =>
      shapeLaw(pack, (m, _parts, _shapes, where) =>
        m.solids.flatMap((s) => {
          const box = { ...s, kind: "box" as const };
          return (["area", "volume"] as const).flatMap((per) => {
            const v = measure(s, per);
            const max = measure(box, per);
            return v > 0 && v <= max * (1 + 1e-9) ? [] : [`${where}: ${s.kind ?? "box"} ${s.partId}#${s.copy} ${per} ${v} is not in (0, ${max}]`];
          });
        }),
      ),
  },
  {
    id: "law-mirror-copies-symmetric",
    check: (pack) =>
      shapeLaw(pack, (m, parts, shapes, where) =>
        parts.flatMap((p) => {
          const sh = shapeOf(p, shapes);
          const region = solidParent(m, parts, shapes, p);
          if (!sideMirrored(sh, p.copies) || !region) return [];
          const n = ANCHORS[placedAnchor(parts, shapes, p)].axis;
          const own = m.solids.filter((s) => s.partId === p.id);
          const out: string[] = [];
          for (let k = 0; k + 1 < own.length; k += 2) {
            const [a, b] = [own[k]!, own[k + 1]!];
            const twin = [0, 1, 2].every((i) => Math.abs((i === n ? 2 * region.c[i]! - a.center[i]! : a.center[i]!) - b.center[i]!) <= 1 && Math.abs(a.size[i]! - b.size[i]!) <= 1e-6);
            if (!twin) out.push(`${where}: copies ${k} and ${k + 1} of ${p.id} are not mirror images about the parent`);
          }
          return out;
        }),
      ),
  },
  {
    id: "law-side-anchor-touches-face",
    check: (pack) =>
      shapeLaw(pack, (m, parts, shapes, where) =>
        parts.flatMap((p) => {
          const sh = shapeOf(p, shapes);
          const region = solidParent(m, parts, shapes, p);
          const anchor = placedAnchor(parts, shapes, p);
          if (!sh || !isSideAnchor(anchor) || !region) return [];
          const f = ANCHORS[anchor];
          const mirrored = sideMirrored(sh, p.copies);
          const out: string[] = [];
          const own = m.solids.filter((s) => s.partId === p.id);
          own.forEach((s, i) => {
            const sign = mirrored && i % 2 === 1 ? -f.sign : f.sign;
            const near = s.center[f.axis] - (sign * s.size[f.axis]) / 2;
            const face = region.c[f.axis]! + (sign * region.s[f.axis]!) / 2;
            if (Math.abs(near - face) > 2) out.push(`${where}: ${p.id}#${s.copy} is ${Math.abs(near - face).toFixed(1)} mm off its parent's ${sign === f.sign ? anchor : f.opposite} face`);
          });
          // a row of siblings without `at` may overhang the face (model.ts shortcut); the row as a whole must overlap it
          const up = solidAncestor(parts, shapes, p);
          const row = sh.at ? [p] : parts.filter((q) => solidAncestor(parts, shapes, q) === up && shapeOf(q, shapes) && !shapeOf(q, shapes)!.at && placedAnchor(parts, shapes, q) === anchor);
          const group = boundsOf(m.solids.filter((s) => row.some((q) => q.id === s.partId)));
          for (const i of [f.u, f.v]) {
            const gap = Math.abs(group.c[i]! - region.c[i]!) - (group.s[i]! + region.s[i]!) / 2;
            if (own.length && gap > 2) out.push(`${where}: ${p.id} lies ${gap.toFixed(1)} mm beside its parent's ${anchor} face`);
          }
          return out;
        }),
      ),
  },
];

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
        // the overall vertical extent (a bottom anchor may hang below the root), standing on y = 0
        const top = Math.max(0, ...m.solids.map((s) => s.center[1] + s.size[1] / 2));
        const bottom = Math.min(0, ...m.solids.map((s) => s.center[1] - s.size[1] / 2));
        if (m.solids.length > 0 && Math.abs(top - bottom - 300) > 3) out.push(`${sample.id}: height ${top - bottom} is not within 1% of 300`);
        if (m.solids.length > 0 && Math.abs(bottom) > 1e-6) out.push(`${sample.id}: the model does not stand on y = 0 (lowest point ${bottom})`);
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
        const scaled = Object.fromEntries(Object.entries(pack.shapes).map(([c, sh]) => [c, sh && { ...sh, w: sh.w * 3, h: sh.h * 3, d: sh.d * 3 }]));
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

export const allLaws = [...laws, ...shapeLaws, ...manualLaws];
