import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import example, { prices } from "../packs/example";
import { buy, mini, part as miniPart } from "./conformance/__fixtures__/mini-pack";
import { createSession } from "./engine";
import { inText, instruct, plural, type InstructInput } from "./instruct";
import { buildModel } from "./model";
import { definePack, PackError } from "./pack";
import type { Option, Part, PartResult } from "./types";

const categories = {
  body: { label: "Body", kinds: ["purchase", "recipe", "free"] as ("purchase" | "recipe" | "free")[] },
  head: { label: "Head", kinds: ["purchase"] as ("purchase" | "recipe" | "free")[] },
  arm: { label: "Arm", kinds: ["purchase", "recipe"] as ("purchase" | "recipe" | "free")[] },
  leg: { label: "Leg", kinds: ["purchase"] as ("purchase" | "recipe" | "free")[] },
};
const pack: InstructInput["pack"] = { name: "Test pack", categories };
const priors = { body: { w: 2, h: 2, d: 1 }, head: { w: 1, h: 1, d: 1 }, arm: { w: 1, h: 1, d: 1 }, leg: { w: 1, h: 1, d: 1 } };

const p = (id: string, category: string, parent: string | null, over: Partial<Part> = {}): Part => ({
  id, category, label: id.charAt(0).toUpperCase() + id.slice(1), confidence: 1, parent, copies: 1, needsConfirm: false, ...over,
});
const opt = (partId: string, kind: Option["kind"], cost: number | null, over: Partial<Option> = {}): Option => ({
  id: `${partId}-${kind}`, partId, kind, tier: `${kind} tier`, skill: 1, cost, ...over,
});
const chosen = (o: Option, coveredBy?: string): PartResult => ({ partId: o.partId, status: "chosen", option: o, excluded: [], ...(coveredBy ? { coveredBy } : {}) });

function run(parts: Part[], results: PartResult[], over: Partial<InstructInput> = {}) {
  return instruct({ parts, results, model: buildModel(parts, priors, { heightMm: 300 }), pack, shopping: [], ...over });
}

const robot = [p("body", "body", null), p("leg", "leg", "body", { copies: 2 }), p("armb", "arm", "body"), p("arma", "arm", "body"), p("head", "head", "body"), p("armc", "arm", "body")];
const robotResults = [
  chosen(opt("body", "recipe", 500)),
  chosen(opt("leg", "purchase", 300)),
  chosen(opt("arma", "purchase", 200)),
  chosen(opt("armb", "purchase", 200)),
  chosen(opt("armc", "recipe", 100)),
  chosen(opt("head", "free", 0)),
];

describe("instruct", () => {
  it("instruct-groups-siblings: same parent, category and how share a step, ordered by category then id", () => {
    const m = run(robot, robotResults);
    expect(m.steps.map((s) => s.partIds)).toEqual([["body"], ["head"], ["arma", "armb"], ["armc"], ["leg"]]);
    expect(m.steps.map((s) => s.how)).toEqual(["make", "own", "buy", "make", "buy"]);
    expect(m.steps.map((s) => s.onto)).toEqual([null, "body", "body", "body", "body"]);
    expect(m.steps.map((s) => s.n)).toEqual([1, 2, 3, 4, 5]);
    expect(m.inTheBox.map((l) => l.partId)).toEqual(["body", "head", "arma", "armb", "armc", "leg"]);
    expect(m.title).toBe("Body");
  });

  it("instruct-generic-titles: start, attach one, attach n with the category plural, and text by how", () => {
    const m = run(robot, robotResults);
    expect(m.steps.map((s) => s.title)).toEqual([
      "Start with the body",
      "Attach the head to the body",
      "Attach the 2 arms to the body",
      "Attach the armc to the body",
      "Attach the 2 legs to the body",
    ]);
    expect(m.steps.map((s) => s.text)).toEqual([
      "Make it from the materials list.",
      "Use the one you already have.",
      "Buy it ready-made (see In the box).",
      "Make it from the materials list.",
      "Buy it ready-made (see In the box).",
    ]);
    expect(m.steps.every((s) => s.tips.length === 0)).toBe(true);
    expect(["Box", "Brush", "Bench", "Glass", "Body", "Key", "Arm"].map(plural)).toEqual(["Boxes", "Brushes", "Benches", "Glasses", "Bodies", "Keys", "Arms"]);
    expect(["Arm", "TV stand", "A", "3D print"].map(inText)).toEqual(["arm", "TV stand", "a", "3D print"]);
  });

  it("instruct-box-lines: cents for all copies, the tier as note, materials passed through", () => {
    const shopping = [{ key: "k", label: "Leg (t)", qty: 2, cents: 600, partIds: ["leg"], price: { cents: 300, currency: "USD", source: "s", url: "u", capturedAt: "2026-12-02", kind: "seeded" as const } }];
    const m = run(robot, robotResults, { shopping });
    expect(m.inTheBox.find((l) => l.partId === "leg")).toEqual({ partId: "leg", label: "Leg", copies: 2, how: "buy", cents: 600, optionId: "leg-purchase", note: "purchase tier" });
    expect(m.materials).toBe(shopping);
  });

  it("instruct-hook-overrides: the pack's hook gets the step's first part, option, parent and siblings", () => {
    const hook = vi.fn((part: Part, o: Option | null, _ctx: { parent: Part | null; siblings: Part[] }) => ({ title: part.id === "head" ? "" : `Fit ${part.id}`, text: `do ${o?.kind ?? "nothing"}`, tips: ["careful"] }));
    const m = run(robot, robotResults, { pack: { ...pack, instruct: hook } });
    expect(hook).toHaveBeenCalledTimes(5);
    const armCall = hook.mock.calls.find((c) => c[0].id === "arma")!;
    expect(armCall[1]?.id).toBe("arma-purchase");
    expect(armCall[2]).toEqual({ parent: robot[0], siblings: [robot[2]] });
    expect(hook.mock.calls[0]![2]).toEqual({ parent: null, siblings: [] });
    expect(m.steps[2]).toMatchObject({ title: "Fit arma", text: "do purchase", tips: ["careful"] });
    expect(m.steps[1]!.title).toBe("Attach the head to the body"); // an empty hook title keeps the generic one
    expect(() => run(robot, robotResults, { pack: { ...pack, instruct: () => ({ text: " " }) } })).toThrow(PackError);
    expect(() => run(robot, robotResults, { pack: { ...pack, instruct: () => ({ text: " " }) } })).toThrow(/pack\.instruct/);
  });

  it("instruct-covers: the owner line carries the cover cost once, a covered part costs 0 and says what it comes with", () => {
    const parts = [p("body", "body", null), p("arm", "arm", "body", { copies: 2 })];
    const cover = opt("body", "purchase", 900, { id: "set", covers: ["arm"] });
    const m = run(parts, [chosen(cover), { partId: "arm", status: "chosen", option: cover, excluded: [], coveredBy: "body" }]);
    expect(m.inTheBox).toEqual([
      { partId: "body", label: "Body", copies: 1, how: "buy", cents: 900, optionId: "set", note: "purchase tier" },
      { partId: "arm", label: "Arm", copies: 2, how: "buy", cents: 0, optionId: "set", note: "comes with body" },
    ]);
  });

  it("instruct-missing-parts: blocked, unpriced and notFree parts are missing, with the reason", () => {
    const parts = [p("body", "body", null), p("head", "head", "body"), p("arm", "arm", "body"), p("leg", "leg", "body")];
    const results: PartResult[] = [
      chosen(opt("body", "purchase", 100)),
      { partId: "head", status: "blocked", lowestSkillNeeded: 4, excluded: [] },
      { partId: "arm", status: "unpriced", excluded: [] },
      { partId: "leg", status: "notFree", gapCents: 50, excluded: [] },
    ];
    const m = run(parts, results);
    expect(m.inTheBox.slice(1).map((l) => [l.how, l.cents, l.note, l.optionId])).toEqual([
      ["missing", null, "needs skill 4", undefined],
      ["missing", null, "no price found", undefined],
      ["missing", null, "not free", undefined],
    ]);
    expect(m.steps.slice(1).map((s) => s.text)).toEqual(["Not in the box yet: needs skill 4.", "Not in the box yet: no price found.", "Not in the box yet: not free."]);
    const hook = vi.fn((_part: Part, _o: Option | null) => ({ text: "x" }));
    run(parts, results, { pack: { ...pack, instruct: hook } });
    expect(hook.mock.calls[1]![1]).toBeNull();
  });

  it("instruct-held-back-parent: a held-back part is transparent; its children attach to the nearest included ancestor", () => {
    const parts = [p("body", "body", null), p("arm", "arm", "body", { needsConfirm: true }), p("head", "head", "arm")];
    const m = run(parts, [chosen(opt("body", "purchase", 100)), { partId: "arm", status: "needsConfirm" }, chosen(opt("head", "purchase", 100))]);
    expect(m.steps.map((s) => [s.partIds, s.onto])).toEqual([[["body"], null], [["head"], "body"]]);
    expect(m.inTheBox.map((l) => l.partId)).toEqual(["body", "head"]);
    expect(m.steps.flatMap((s) => s.scene.solids.map((x) => x.partId))).not.toContain("arm");

    const rootHeld = [p("body", "body", null, { needsConfirm: true }), p("head", "head", "body"), p("arm", "arm", "body")];
    const r = run(rootHeld, [{ partId: "body", status: "needsConfirm" }, chosen(opt("head", "purchase", 1)), chosen(opt("arm", "purchase", 1))]);
    expect(r.title).toBe("Test pack");
    expect(r.steps.map((s) => [s.partIds, s.onto, s.title])).toEqual([
      [["head"], null, "Start with the head"],
      [["arm"], null, "Add the arm"],
    ]);
  });

  it("instruct-scene: solids build up, the new parts are highlighted, explode points from parent to child", () => {
    const m = run(robot, robotResults);
    expect(m.steps.map((s) => s.scene.solids.length)).toEqual([1, 2, 4, 5, 7]);
    expect(m.steps[2]!.scene.highlight).toEqual(["arma", "armb"]);
    expect(m.steps[0]!.scene.explode).toEqual([0, 0, 0]);
    for (const s of m.steps.slice(1)) {
      expect(s.scene.explode[1]).toBeGreaterThan(0); // children sit on the parent's top face
      expect(s.scene.explode.every((v) => Number.isInteger(Math.round(v * 100)) && !Object.is(v, -0))).toBe(true);
    }
  });

  it("instruct-model-unavailable: no solids and no explode, the manual still lists every step", () => {
    const m = run(robot, robotResults, { model: "model unavailable" });
    expect(m.steps).toHaveLength(5);
    expect(m.steps.every((s) => s.scene.solids.length === 0 && s.scene.explode.join() === "0,0,0")).toBe(true);
  });

  it("instruct-empty-parts: no parts gives no steps and an empty box", () => {
    const m = instruct({ parts: [], results: [], model: "model unavailable", pack, shopping: [] });
    expect(m).toEqual({ title: "Test pack", inTheBox: [], materials: [], steps: [] });
  });

  it("definepack-instruct-must-be-function: a non-function hook is rejected naming instruct", () => {
    expect(() => definePack({ ...example, instruct: "steps" as never })).toThrow(/pack\.instruct/);
    expect(definePack({ ...example, instruct: () => ({ text: "ok" }) }).instruct).toBeTypeOf("function");
  });

  it("plan-has-manual: session.plan runs Instruct before Verdict and the verdict sees the manual", () => {
    const verdict = vi.fn((plan: { manual: { steps: unknown[] } }) => `steps ${plan.manual.steps.length}`);
    const pk = mini({ a: [buy("x", 100)], b: [buy("y", 200)] }, { verdict });
    const s = createSession({ pack: pk, settings: { skill: 3, heightMm: 100 } });
    s.setParts([miniPart("a"), miniPart("b", "a"), miniPart("c", "a", 0.3)]);
    const plan = s.plan();
    expect(plan.manual.steps.map((x) => x.partIds)).toEqual([["a"], ["b"]]);
    expect(plan.verdict).toBe("steps 2");
    expect(verdict.mock.calls.at(-1)![0].manual).toBe(plan.manual);
    const ex = createSession({ pack: example, settings: { skill: 3, heightMm: 300 }, price: (k) => prices[k] ?? null });
    ex.setParts(example.samples[0]!.reading);
    expect(ex.plan().manual.steps[0]!.partIds).toEqual(["base"]);
  });
});

// Random trees: parent index below the child's, random categories (one unknown), held-back flags and results.
const tree = fc.integer({ min: 0, max: 12 }).chain((n) =>
  fc.tuple(
    ...Array.from({ length: n }, (_, i) =>
      fc.record({
        parent: i === 0 ? fc.constant(-1) : fc.nat({ max: i - 1 }),
        category: fc.constantFrom("body", "head", "arm", "leg", "other"),
        copies: fc.integer({ min: 1, max: 3 }),
        held: fc.boolean(),
        how: fc.constantFrom("purchase", "recipe", "free", "blocked", "unpriced"),
      }),
    ),
  ),
);
const build = (rows: { parent: number; category: string; copies: number; held: boolean; how: string }[]) => {
  const parts = rows.map((r, i) => p(`p${String(i).padStart(2, "0")}`, r.category, r.parent < 0 ? null : `p${String(r.parent).padStart(2, "0")}`, { copies: r.copies, needsConfirm: r.held }));
  const results = rows.map((r, i): PartResult => {
    const id = parts[i]!.id;
    if (r.held) return { partId: id, status: "needsConfirm" };
    if (r.how === "blocked") return { partId: id, status: "blocked", lowestSkillNeeded: 5, excluded: [] };
    if (r.how === "unpriced") return { partId: id, status: "unpriced", excluded: [] };
    return chosen(opt(id, r.how as Option["kind"], r.how === "free" ? 0 : 100 * (i + 1)));
  });
  return { parts, results };
};

describe("instruct properties on random trees", () => {
  it("instruct-laws-on-random-trees: every included part once, parent first, root first, held back left out, deterministic", () => {
    fc.assert(
      fc.property(tree, fc.boolean(), (rows, withModel) => {
        const { parts, results } = build(rows);
        const model = withModel ? buildModel(parts, { ...priors, other: { w: 1, h: 1, d: 1 } }, { heightMm: 300 }) : "model unavailable";
        const m = instruct({ parts, results, model, pack, shopping: [] });
        const included = parts.filter((x) => !x.needsConfirm).map((x) => x.id);
        const ids = m.steps.flatMap((s) => s.partIds);
        expect([...ids].sort()).toEqual([...included].sort());
        expect(m.inTheBox.map((l) => l.partId)).toEqual(ids);
        const at = new Map(m.steps.flatMap((s) => s.partIds.map((id) => [id, s.n] as const)));
        for (const s of m.steps) {
          if (s.onto !== null) expect(at.get(s.onto)!).toBeLessThan(s.n);
          for (const v of s.scene.explode) expect(Number.isFinite(v)).toBe(true);
          for (const x of s.scene.solids) expect(at.has(x.partId) && at.get(x.partId)! <= s.n).toBe(true);
        }
        const root = parts.find((x) => x.parent === null);
        if (m.steps[0]) expect(m.steps[0].onto).toBeNull();
        if (root && !root.needsConfirm) expect(m.steps[0]!.partIds).toEqual([root.id]);
        expect(JSON.stringify(instruct({ parts, results, model, pack, shopping: [] }))).toBe(JSON.stringify(m));
      }),
      { numRuns: 300 },
    );
  });
});
