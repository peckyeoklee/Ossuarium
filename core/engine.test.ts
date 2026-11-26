import { beforeEach, describe, expect, it } from "vitest";
import { createSession } from "./engine";
import { definePack, type Level } from "./pack";
import type { Judged, Part, Skill } from "./types";
import { toParts } from "./vision";

type Tier = "fold" | "flat" | "skip";
interface Attrs {
  size: number;
}
interface Settings {
  age: Skill;
}

const level = (n: Skill): Level => ({ level: n, label: `L${n}`, examples: ["cut"] });

let judgedIds: string[] = [];
let verdictCalls = 0;

const option = (part: Part<Attrs>, tier: Tier, cost: number, minutes: number, skill: Skill, steps: string[]) => ({
  id: `${part.id}-${tier}`,
  partId: part.id,
  tier,
  label: `${tier} ${part.label}`,
  cost,
  minutes,
  skill,
  steps,
  payload: { net: tier },
});

const pack = definePack({
  id: "paper-test",
  name: "Paper test",
  tiers: { fold: { label: "Fold" }, flat: { label: "Flat" }, skip: { label: "Skip" } },
  taxonomy: [
    { id: "body", label: "Body", tiers: ["fold", "flat"], hints: [] },
    { id: "head", label: "Head", tiers: ["fold", "flat", "skip"], hints: [] },
    { id: "horn", label: "Horn", tiers: ["flat", "skip"], hints: [] },
  ],
  difficulty: [level(1), level(2), level(3), level(4), level(5)],
  objective: { label: "Simplification", unit: "points", format: (n: number) => `${n} pts` },
  async judge(part: Part<Attrs>, _settings: Settings): Promise<Judged<Tier, { net: string }>> {
    judgedIds.push(part.id);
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
    { id: "f", title: "F", seeded: true, parts: [], settings: { age: 3 }, minutes: 30, skill: 3, budget: 10 },
  ],
});

const dissected = (id: string, category: string, size = 1, confidence = 0.9) => ({
  id,
  category,
  label: id,
  confidence,
  attrs: { size },
});

const body = dissected("body", "body", 2);
const head = dissected("head", "head");
const horn = dissected("horn", "horn");
const roomy = { budget: 100, minutes: 35, skill: 5 as Skill };

beforeEach(() => {
  judgedIds = [];
  verdictCalls = 0;
});

describe("createSession", () => {
  it("does not judge or solve while a part needs confirmation", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, dissected("head", "head", 1, 0.4)]));
    expect(await s.plan(roomy)).toEqual({ kind: "needsConfirmation", partIds: ["head"] });
    expect(judgedIds).toEqual([]);
  });

  it("applies a confirmation patch and then plans", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, dissected("head", "head", 1, 0.4)]));
    s.confirm("head", { label: "big head" });
    expect(s.parts()[1]).toMatchObject({ label: "big head", needsConfirmation: false });
    expect((await s.plan(roomy)).kind).toBe("planned");
  });

  it("re-judges only the parts whose id, category, label or attrs changed", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, head, horn]));
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head", "horn"]);

    judgedIds = [];
    await s.plan({ ...roomy, minutes: 60 });
    s.confirm("horn");
    await s.plan(roomy);
    expect(judgedIds).toEqual([]);

    s.confirm("head", { attrs: { size: 3 } });
    await s.plan(roomy);
    expect(judgedIds).toEqual(["head"]);

    judgedIds = [];
    s.setParts(toParts([body, { ...horn, label: "left horn" }, dissected("horn2", "horn")]));
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["horn", "horn2"]);
  });

  it("re-judges every part when the settings change", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, head]));
    await s.plan(roomy);
    judgedIds = [];
    s.setSettings({ age: 4 });
    await s.plan(roomy);
    expect(judgedIds.sort()).toEqual(["body", "head"]);
  });

  it("returns reasons and explain lines without calling the verdict when nothing fits", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, head]));
    const out = await s.plan({ budget: 100, minutes: 1, skill: 5 });
    if (out.kind !== "infeasible") throw new Error(`expected infeasible, got ${out.kind}`);
    expect(out.result.reasons).toEqual(["fastest plan takes 6 min > 1 min"]);
    expect(out.judged.map((j) => j.part.id)).toEqual(["body", "head"]);
    expect(out.explain).toHaveLength(2);
    expect(verdictCalls).toBe(0);
  });

  describe("a planned result", () => {
    const planned = async () => {
      const s = createSession(pack, { age: 3 });
      s.setParts(toParts([horn, body, head]), { seeded: true });
      const out = await s.plan(roomy);
      if (out.kind !== "planned") throw new Error(`expected planned, got ${out.kind}`);
      return out;
    };

    it("orders parts and steps by taxonomy and groups parts by tier", async () => {
      const { plan } = await planned();
      expect(plan.chosen.map((c) => c.option.id)).toEqual(["body-fold", "head-fold", "horn-flat"]);
      expect(plan.byTier).toEqual({ fold: ["body", "head"], flat: ["horn"] });
      expect(plan.steps).toEqual([
        { partId: "body", text: "Cut the net", skill: 2, minutes: 11 },
        { partId: "body", text: "Fold and glue", skill: 2, minutes: 10 },
        { partId: "head", text: "Cut the net", skill: 2, minutes: 6 },
        { partId: "head", text: "Fold and glue", skill: 2, minutes: 5 },
        { partId: "horn", text: "Cut the shape", skill: 1, minutes: 3 },
      ]);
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
  });

  it("passes a failing verdict through with its reasons", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body, head, horn]));
    const out = await s.plan({ budget: 100, minutes: 9, skill: 1 });
    expect(out).toMatchObject({ kind: "planned", verdict: { ok: false, headline: "Won't glue yet" } });
    if (out.kind === "planned") expect(out.verdict.reasons.length).toBeGreaterThan(0);
  });

  it("marks a plan seeded only when its parts came from a fixture", async () => {
    const s = createSession(pack, { age: 3 });
    s.setParts(toParts([body]), { seeded: true });
    s.setParts(toParts([body]));
    expect(await s.plan(roomy)).toMatchObject({ kind: "planned", plan: { seeded: false } });
  });

  it("rejects parts outside the taxonomy and duplicate ids", () => {
    const s = createSession(pack, { age: 3 });
    expect(() => s.setParts(toParts([dissected("t", "tail")]))).toThrow(/tail/);
    expect(() => s.setParts(toParts([body, body]))).toThrow(/unique/);
    s.setParts(toParts([body]));
    expect(() => s.confirm("body", { category: "tail" })).toThrow(/tail/);
    expect(() => s.confirm("nope")).toThrow(/nope/);
  });
});

