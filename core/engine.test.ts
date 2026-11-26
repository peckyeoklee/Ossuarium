import fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import { createSession, FORCED_HEADLINE, planAt, type Solved } from "./engine";
import { definePack, type JudgeContext, type Level } from "./pack";
import { SKILLS, type Copies, type Dissection, type DissectedPart, type Judged, type Part, type Placement, type Skill } from "./types";
import { defaultPlacement, seen, stated, TreeError, WHOLE } from "./vision";

type Tier = "fold" | "flat" | "skip";
interface Attrs {
  size: number;
}
interface Settings {
  age: Skill;
}

const level = (n: Skill): Level => ({ level: n, label: `L${n}`, examples: ["cut"] });
const difficulty = [level(1), level(2), level(3), level(4), level(5)] as const;
const OPEN = Number.MAX_SAFE_INTEGER;

let judgedIds: string[] = [];
let contexts = new Map<string, JudgeContext<Attrs>>();
let verdictCalls = 0;

const option = (part: Part<Attrs>, tier: Tier, cost: number, minutes: number, skill: Skill, steps: string[]) => ({
  id: tier,
  partId: part.id,
  tier,
  label: `${tier} ${part.label}`,
  cost,
  minutes,
  skill,
  steps,
  payload: { net: tier },
});

const space = { views: ["front", "side"], sides: ["front", "back", "top", "bottom", "left", "right"] };

const pack = definePack({
  id: "paper-test",
  name: "Paper test",
  tiers: { fold: { label: "Fold" }, flat: { label: "Flat" }, skip: { label: "Skip" } },
  omitTier: "skip",
  taxonomy: [
    { id: "body", label: "Body", tiers: ["fold", "flat"], hints: [] },
    { id: "head", label: "Head", tiers: ["fold", "flat", "skip"], hints: [], defaults: { side: "top" } },
    { id: "horn", label: "Horn", tiers: ["flat", "skip"], hints: [], defaults: { side: "top" } },
  ],
  ...space,
  difficulty,
  objective: { label: "Simplification", unit: "points", format: (n: number) => `${n} pts` },
  async judge(part: Part<Attrs>, _settings: Settings, ctx: JudgeContext<Attrs>): Promise<Judged<Tier, { net: string }>> {
    judgedIds.push(part.id);
    contexts.set(part.id, ctx);
    const s = part.attrs.size;
    const fold = option(part, "fold", 0, 10 * s + 1, 2, ["Cut the net", "Fold and glue"]);
    const flat = option(part, "flat", 4, 3 * s, 1, ["Cut the shape"]);
    const skip = option(part, "skip", 10, 0, 1, []);
    if (part.category === "body") return { options: [fold, flat], excluded: [] };
    if (part.category === "head") return { options: [fold, flat, skip], excluded: [] };
    return { options: [flat, skip], excluded: [{ option: fold, reason: "too small to fold" }] };
  },
  verdict(plan, settings) {
    verdictCalls++;
    const skipped = plan.chosen.filter((c) => c.option.tier === "skip").map((c) => `${c.part.label} is skipped`);
    return skipped.length === 0
      ? { ok: true, headline: `Glues together at age band ${settings.age}`, reasons: [] }
      : { ok: false, headline: "Won't glue yet", reasons: skipped };
  },
  theme: { layout: "sheets", tokens: {}, copy: {} },
  fixtures: [
    { id: "f", title: "F", seeded: true, frame: { view: stated("front") }, parts: [], settings: { age: 3 }, minutes: 30, skill: 3, budget: 10 },
  ],
});

const placed = (category: string, parent: string | null, place: Partial<Placement> = {}): Placement => ({
  ...defaultPlacement(pack, category, WHOLE, seen(parent, 0.9)),
  ...place,
});

const dissected = (id: string, category: string, parent: string | null, size = 1, confidence = 0.9): DissectedPart<Attrs> => ({
  id,
  category,
  label: id,
  confidence,
  attrs: { size },
  place: placed(category, parent),
});

const front = { view: seen("front", 0.9) };
const read = (...parts: DissectedPart<Attrs>[]): Dissection<Attrs> => ({ frame: front, parts });

const body = dissected("body", "body", null, 2);
const head = dissected("head", "head", "body");
const horn = dissected("horn", "horn", "head");
const roomy = { budget: 100, minutes: 35, skill: 5 as Skill };

const session = (d: Dissection<Attrs>, seeded = false) => {
  const s = createSession(pack, { age: 3 });
  s.setDissection(d, { seeded });
  return s;
};

const treeError = (act: () => void) => {
  try {
    act();
  } catch (e) {
    if (e instanceof TreeError) return { partId: e.partId, problem: e.problem };
    throw e;
  }
  return null;
};

beforeEach(() => {
  judgedIds = [];
  contexts = new Map();
  verdictCalls = 0;
});

describe("confirm step", () => {
  it("does not judge or solve while a part needs confirmation", async () => {
    const s = session(read(body, dissected("head", "head", "body", 1, 0.4)));
    expect(await s.plan(roomy)).toEqual({ kind: "needsConfirmation", partIds: ["head"], view: false });
    expect(judgedIds).toEqual([]);
  });

  it("asks for the view while the frame's view is below 0.6, and plans once it is stated", async () => {
    const s = createSession(pack, { age: 3 });
    s.setDissection({ frame: { view: { value: "front", told: "assumed", confidence: 0.5 } }, parts: [body] });
    expect(await s.plan(roomy)).toEqual({ kind: "needsConfirmation", partIds: [], view: true });
    s.setView("side");
    expect(s.frame().view).toEqual({ value: "side", told: "stated", confidence: 1 });
    expect((await s.plan(roomy)).kind).toBe("planned");
  });

  it("rejects a view the pack does not have and keeps the old one", () => {
    const s = session(read(body));
    expect(treeError(() => s.setView("top"))).toEqual({ partId: null, problem: "claim" });
    expect(s.frame()).toEqual(front);
  });

  it("applies a confirmation patch and then plans", async () => {
    const s = session(read(body, dissected("head", "head", "body", 1, 0.4)));
    s.confirm("head", { label: "big head" });
    expect(s.parts()[1]).toMatchObject({ label: "big head", needsConfirmation: false });
    expect((await s.plan(roomy)).kind).toBe("planned");
  });

  it("asks for a part whose parent, side or copies claim is unsure", async () => {
    const unsureSide = { ...head, place: { ...head.place, side: seen("back", 0.3) } };
    const s = session(read(body, unsureSide));
    expect(await s.plan(roomy)).toMatchObject({ kind: "needsConfirmation", partIds: ["head"] });
  });

  it("sets a patched parent, side or copies to stated and leaves the rest as read", () => {
    const s = session(read(body, head, dissected("horn", "horn", "body")));
    s.confirm("horn", { place: { parent: "head", side: "left", copies: { n: 2, mirror: true } } });
    const { place } = s.parts().find((p) => p.id === "horn")!;
    expect(place.parent).toEqual(stated("head"));
    expect(place.side).toEqual(stated("left"));
    expect(place.copies).toEqual(stated({ n: 2, mirror: true }));
    expect(place.region).toEqual(horn.place.region);
    expect(s.parts().find((p) => p.id === "head")!.place.side.told).toBe("assumed");
  });

  it("re-checks the tree on every patch and keeps the parts when a patch breaks it", () => {
    const s = session(read(body, head, horn));
    expect(treeError(() => s.confirm("head", { place: { parent: "horn" } }))).toEqual({ partId: "head", problem: "cycle" });
    expect(treeError(() => s.confirm("horn", { place: { parent: "tail" } }))).toEqual({ partId: "horn", problem: "parent" });
    expect(treeError(() => s.confirm("horn", { place: { side: "inside" } }))).toEqual({ partId: "horn", problem: "claim" });
    expect(treeError(() => s.confirm("body", { category: "tail" }))).toEqual({ partId: "body", problem: "category" });
    expect(s.parts().map((p) => p.place.parent.value)).toEqual([null, "body", "head"]);
    expect(() => s.confirm("nope")).toThrow(/nope/);
  });

  it("makes a part the root when its parent is patched to none, hanging the old root from it", () => {
    const s = session(read(body, head, horn));
    s.confirm("head", { place: { parent: null } });
    expect(s.parts().map((p) => [p.id, p.place.parent.value])).toEqual([
      ["body", "head"],
      ["head", null],
      ["horn", "head"],
    ]);
  });

  it("rejects a dissection with two roots or a cycle, naming the part", () => {
    const s = createSession(pack, { age: 3 });
    expect(treeError(() => s.setDissection(read(body, dissected("head", "head", null))))).toEqual({ partId: "head", problem: "root" });
    const loop = read(body, dissected("head", "head", "horn"), dissected("horn", "horn", "head"));
    expect(treeError(() => s.setDissection(loop))).toEqual({ partId: "head", problem: "cycle" });
    expect(treeError(() => s.setDissection(read(body, body)))).toEqual({ partId: "body", problem: "duplicate" });
    expect(s.parts()).toEqual([]);
  });
});

describe("judging", () => {
  it("hands judge the frame, the part's parent, its children and every part", async () => {
    const s = session(read(body, head, horn));
    await s.plan(roomy);
    const ctx = contexts.get("head")!;
    expect(ctx.frame).toEqual(front);
    expect(ctx.parent?.id).toBe("body");
    expect(ctx.children.map((p) => p.id)).toEqual(["horn"]);
    expect(ctx.parts.map((p) => p.id)).toEqual(["body", "head", "horn"]);
    expect(contexts.get("body")!.parent).toBeNull();
  });

  it("re-judges only the parts whose own reading, parent or children changed", async () => {
    const s = session(read(body, head, horn, dissected("horn2", "horn", "body")));
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head", "horn", "horn2"]);

    judgedIds = [];
    await s.plan({ ...roomy, minutes: 60 });
    s.confirm("horn");
    expect(judgedIds).toEqual([]);

    s.confirm("horn", { attrs: { size: 3 } });
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["head", "horn"]);

    judgedIds = [];
    s.confirm("head", { attrs: { size: 2 } });
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head", "horn"]);

    judgedIds = [];
    s.confirm("horn2", { place: { side: "front" } });
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "horn2"]);
  });

  it("re-judges every part when the view or the settings change", async () => {
    const s = session(read(body, head));
    await s.plan(roomy);
    judgedIds = [];
    s.setView("side");
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head"]);
    judgedIds = [];
    s.setSettings({ age: 4 });
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head"]);
  });
});

describe("an infeasible plan", () => {
  it("returns reasons and explain lines for every part without calling the verdict", async () => {
    const s = session(read(body, head));
    const out = await s.plan({ budget: 100, minutes: 1, skill: 5 });
    if (out.kind !== "infeasible") throw new Error(`expected infeasible, got ${out.kind}`);
    expect(out.result.reasons).toEqual(["fastest plan takes 6 min > 1 min"]);
    expect(out.problem.judged.map((j) => j.part.id)).toEqual(["body", "head"]);
    expect(out.explain).toHaveLength(2);
    expect(verdictCalls).toBe(0);
  });
});

describe("a planned result", () => {
  const planned = async () => {
    const out = await session(read(horn, body, head), true).plan(roomy);
    if (out.kind !== "planned") throw new Error(`expected planned, got ${out.kind}`);
    return out;
  };

  it("orders parts and steps parent first, lists each joint and groups parts by tier", async () => {
    const { plan } = await planned();
    expect(plan.chosen.map((c) => `${c.part.id}:${c.option.id}`)).toEqual(["body:fold", "head:fold", "horn:flat"]);
    expect(plan.byTier).toEqual({ fold: ["body", "head"], flat: ["horn"] });
    expect(plan.steps).toEqual([
      { partId: "body", text: "Cut the net", skill: 2, minutes: 11 },
      { partId: "body", text: "Fold and glue", skill: 2, minutes: 10 },
      { partId: "head", text: "Cut the net", skill: 2, minutes: 6 },
      { partId: "head", text: "Fold and glue", skill: 2, minutes: 5 },
      { partId: "horn", text: "Cut the shape", skill: 1, minutes: 3 },
    ]);
    expect(plan.joints).toEqual([
      { childId: "head", parentId: "body", side: "top" },
      { childId: "horn", parentId: "head", side: "top" },
    ]);
    expect(plan.frame).toEqual(front);
    expect(plan.lost).toEqual([]);
  });

  it("has totals in the pack's unit, the exclusions and the seeded flag", async () => {
    const { plan } = await planned();
    expect(plan.packId).toBe("paper-test");
    expect(plan.seeded).toBe(true);
    expect(plan.totals).toEqual({ cost: 4, costLabel: "4 pts", minutes: 35, maxSkill: 2 });
    expect(plan.excluded).toEqual([{ partId: "horn", label: "fold horn", reason: "too small to fold" }]);
    expect(plan.chosen[2]!.explain[0]).toBe("flat horn: chosen, lowest cost (4 pts, 3 min)");
  });

  it("carries the pack's verdict for the current settings, called once", async () => {
    const out = await planned();
    expect(out.verdict).toEqual({ ok: true, headline: "Glues together at age band 3", reasons: [] });
    expect(verdictCalls).toBe(1);
    expect(out.frontier.points.length).toBeGreaterThan(0);
  });

  it("exports as JSON and reads back unchanged", async () => {
    const { plan } = await planned();
    expect(JSON.parse(JSON.stringify(plan))).toEqual(plan);
  });

  it("passes a failing verdict through with its reasons, and lists a chosen skip as lost but not forced", async () => {
    const out = await session(read(body, head, horn)).plan({ budget: 100, minutes: 9, skill: 1 });
    expect(out).toMatchObject({ kind: "planned", verdict: { ok: false, headline: "Won't glue yet" } });
    if (out.kind !== "planned") return;
    expect(out.verdict.reasons.length).toBeGreaterThan(0);
    expect(out.plan.lost).toEqual([{ partId: expect.any(String), forced: false }]);
  });

  it("marks a plan seeded only when its parts came from a fixture", async () => {
    const s = createSession(pack, { age: 3 });
    s.setDissection(read(body), { seeded: true });
    s.setDissection(read(body));
    expect(await s.plan(roomy)).toMatchObject({ kind: "planned", plan: { seeded: false } });
  });
});

interface Row {
  id: string;
  tier: "make" | "skip";
  cost: number;
  minutes: number;
  skill: Skill;
}

const table = definePack({
  id: "table",
  name: "Option table",
  tiers: { make: { label: "Make" }, skip: { label: "Leave off" } },
  omitTier: "skip",
  taxonomy: [
    { id: "trunk", label: "Trunk", tiers: ["make", "skip"], hints: [] },
    { id: "limb", label: "Limb", tiers: ["make", "skip"], hints: [] },
    { id: "leaf", label: "Leaf", tiers: ["make", "skip"], hints: [] },
  ],
  views: ["front"],
  sides: ["on"],
  difficulty,
  objective: { label: "Effort", unit: "points", format: String },
  async judge(part: Part<{ rows: Row[] }>) {
    const options = part.attrs.rows.map((r) => ({ ...r, partId: part.id, label: r.id, steps: [`${part.id} ${r.id}`], payload: null }));
    return { options, excluded: [] };
  },
  verdict: () => ({ ok: true, headline: "Ready", reasons: [] }),
  theme: { layout: "grid", tokens: {}, copy: {} },
  fixtures: [{ id: "t", title: "T", seeded: true, frame: { view: stated("front") }, parts: [], settings: null, minutes: 1, skill: 1, budget: 1 }],
});

type Row2 = DissectedPart<{ rows: Row[] }>;

const row = (id: string, cost: number, minutes: number, skill: Skill = 1, tier: Row["tier"] = "make"): Row => ({ id, tier, cost, minutes, skill });

const tableRead = (parts: Row2[]): Dissection<{ rows: Row[] }> => ({ frame: { view: stated("front") }, parts });

function tablePart(id: string, parent: string | null, rows: Row[], over: { category?: string; twin?: string; copies?: Copies } = {}): Row2 {
  const category = over.category ?? (parent === null ? "trunk" : "limb");
  const place = defaultPlacement(table, category, WHOLE, stated(parent));
  return {
    id,
    category,
    label: id,
    confidence: 1,
    attrs: { rows },
    place: { ...place, twin: over.twin ?? null, ...(over.copies && { copies: stated(over.copies) }) },
  };
}

const planTable = async (parts: Row2[], limits = { budget: OPEN, minutes: OPEN, skill: 5 as Skill }) => {
  const s = createSession(table, null);
  s.setDissection(tableRead(parts));
  return s.plan(limits);
};

describe("copies", () => {
  it("counts a part standing for n copies n times in cost, minutes and its steps", async () => {
    const out = await planTable([tablePart("trunk", null, [row("a", 1, 2)]), tablePart("leaf", "trunk", [row("a", 3, 5)], { copies: { n: 4, mirror: false } })]);
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.totals).toMatchObject({ cost: 1 + 3 * 4, minutes: 2 + 5 * 4 });
    expect(out.plan.steps.find((s) => s.partId === "leaf")!.minutes).toBe(20);
  });
});

describe("mirror twins", () => {
  const optionTable = fc.uniqueArray(
    fc.record({
      id: fc.constantFrom("a", "b", "c", "d"),
      cost: fc.integer({ min: 0, max: 9 }),
      minutes: fc.integer({ min: 0, max: 9 }),
      skill: fc.constantFrom(...SKILLS),
    }),
    { minLength: 1, maxLength: 4, selector: (r) => r.id },
  );
  const limits = fc.record({ budget: fc.integer({ min: 0, max: 40 }), minutes: fc.integer({ min: 0, max: 40 }), skill: fc.constantFrom(...SKILLS) });

  it("always get the same option, and cost what both of them cost", async () => {
    await fc.assert(
      fc.asyncProperty(optionTable, optionTable, optionTable, fc.integer({ min: 1, max: 3 }), limits, async (t1, t2, t3, n, l) => {
        const rows = (t: typeof t1) => t.map((r) => row(r.id, r.cost, r.minutes, r.skill));
        const parts = [
          tablePart("trunk", null, rows(t3)),
          tablePart("left", "trunk", rows(t1), { twin: "right", copies: { n, mirror: false } }),
          tablePart("right", "trunk", rows(t2), { twin: "left" }),
        ];
        const out = await planTable(parts, l);
        if (out.kind !== "planned") return;
        const pick = (id: string) => out.plan.chosen.find((c) => c.part.id === id)!.option;
        expect(pick("left").id).toBe(pick("right").id);
        const cost = out.plan.chosen.reduce((s, c) => s + c.option.cost * c.part.place.copies.value.n, 0);
        expect(out.plan.totals.cost).toBe(cost);
      }),
      { numRuns: 200 },
    );
  });

  it("are solved together even when each alone would pick differently, and say why the other option lost", async () => {
    const parts = [
      tablePart("trunk", null, [row("a", 0, 1)]),
      tablePart("left", "trunk", [row("cheap", 0, 9), row("quick", 5, 1)], { twin: "right" }),
      tablePart("right", "trunk", [row("quick", 5, 1)], { twin: "left" }),
    ];
    const out = await planTable(parts);
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.chosen.map((c) => c.option.id)).toEqual(["a", "quick", "quick"]);
    expect(out.plan.excluded).toEqual([{ partId: "left", label: "cheap", reason: "not possible for right, its mirror twin" }]);
  });
});

describe("forced loss", () => {
  it("lists a part left off because nothing else was possible as forced, and never lets the verdict say ok", async () => {
    const out = await planTable([tablePart("trunk", null, [row("a", 0, 1)]), tablePart("limb", "trunk", [row("skip", 10, 0, 1, "skip")])]);
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.lost).toEqual([{ partId: "limb", forced: true }]);
    expect(out.verdict).toEqual({ ok: false, headline: FORCED_HEADLINE, reasons: ["limb: every way to make it was ruled out"] });
  });

  it("counts a twin whose partner shares only the omit tier as forced", async () => {
    const parts = [
      tablePart("trunk", null, [row("a", 0, 1)]),
      tablePart("left", "trunk", [row("x", 0, 1), row("skip", 10, 0, 1, "skip")], { twin: "right" }),
      tablePart("right", "trunk", [row("y", 0, 1), row("skip", 10, 0, 1, "skip")], { twin: "left" }),
    ];
    const out = await planTable(parts);
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.lost).toEqual([
      { partId: "left", forced: true },
      { partId: "right", forced: true },
    ]);
    expect(out.verdict.ok).toBe(false);
  });

  it("keeps an ok verdict when the omit tier was chosen to fit the time", async () => {
    const out = await planTable(
      [tablePart("trunk", null, [row("a", 0, 1)]), tablePart("limb", "trunk", [row("slow", 0, 50), row("skip", 10, 0, 1, "skip")])],
      { budget: OPEN, minutes: 10, skill: 5 },
    );
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.lost).toEqual([{ partId: "limb", forced: false }]);
    expect(out.verdict.ok).toBe(true);
  });
});

describe("step order", () => {
  const trees = fc.integer({ min: 1, max: 12 }).chain((n) =>
    fc.record({
      parents: fc.tuple(...Array.from({ length: n }, (_, i) => fc.integer({ min: 0, max: Math.max(0, i - 1) }))),
      categories: fc.array(fc.constantFrom("limb", "leaf"), { minLength: n, maxLength: n }),
      order: fc.shuffledSubarray(Array.from({ length: n }, (_, i) => i), { minLength: n, maxLength: n }),
    }),
  );

  it("puts every part's steps after all of its ancestors' steps, on any tree", async () => {
    await fc.assert(
      fc.asyncProperty(trees, async ({ parents, categories, order }) => {
        const parts = order.map((i) =>
          tablePart(`p${i}`, i === 0 ? null : `p${parents[i]}`, [row("a", 1, 1)], { category: i === 0 ? "trunk" : categories[i]! }),
        );
        const out = await planTable(parts);
        if (out.kind !== "planned") throw new Error(out.kind);
        const at = new Map(out.plan.steps.map((s, k) => [s.partId, k]));
        for (const { part } of out.plan.chosen) {
          for (let up = part.place.parent.value; up !== null; up = parts.find((p) => p.id === up)!.place.parent.value) {
            expect(at.get(up)!).toBeLessThan(at.get(part.id)!);
          }
        }
      }),
      { numRuns: 200 },
    );
  });

  it("breaks ties between ready parts by taxonomy order", async () => {
    const parts = [
      tablePart("trunk", null, [row("a", 1, 1)]),
      tablePart("leaf", "trunk", [row("a", 1, 1)], { category: "leaf" }),
      tablePart("limb", "trunk", [row("a", 1, 1)], { category: "limb" }),
      tablePart("twig", "limb", [row("a", 1, 1)], { category: "leaf" }),
    ];
    const out = await planTable(parts);
    if (out.kind !== "planned") throw new Error(out.kind);
    expect(out.plan.steps.map((s) => s.partId)).toEqual(["trunk", "limb", "leaf", "twig"]);
  });
});

describe("planAt (the slider binding)", () => {
  it("gives the same plan, verdict and explain lines as a fresh solve, at every lesson length", async () => {
    const s = session(read(body, head, horn), true);
    const solved = (await s.plan({ budget: OPEN, minutes: OPEN, skill: 3 })) as Solved<Tier, Attrs, { net: string }>;
    expect(solved.kind).toBe("planned");
    for (let minutes = 0; minutes <= 40; minutes++) {
      const limits = { budget: 30, minutes, skill: 3 as Skill };
      const fresh = await s.plan(limits);
      const picked = planAt(pack, solved, { age: 3 }, limits);
      if (fresh.kind === "planned") {
        expect(picked).toEqual({ kind: "planned", result: fresh.result, plan: fresh.plan, verdict: fresh.verdict, explain: fresh.plan.chosen.map((c) => c.explain) });
      } else {
        expect(fresh.kind).toBe("infeasible");
        expect(picked).toEqual({ kind: "infeasible", result: fresh.kind === "infeasible" ? fresh.result : null, explain: fresh.kind === "infeasible" ? fresh.explain : null });
      }
    }
  });
});
