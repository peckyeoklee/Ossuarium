import { describe, expect, it } from "vitest";
import type { Part, Skill } from "../../core/types";
import { defaultPlacement, stated, WHOLE } from "../../core/vision";
import { vec } from "./geometry";
import { judge } from "./judge";
import { sides, taxonomy } from "./taxonomy";
import { planOf, type Pick } from "./scripts/plan";
import type { PaperAttrs, PaperSettings, PartTool, ShapeHint } from "./types";
import { layoutSheets, verdict, WONT_GLUE } from "./verdict";

const settings = (over: Partial<PaperSettings> = {}): PaperSettings => ({ ageBand: 3, heightCm: 10, sheetLimit: 5, ...over });

function part(id: string, category: PartTool, w: number, h: number, hint: ShapeHint): Part<PaperAttrs> {
  return {
    id,
    category,
    label: id,
    confidence: 1,
    needsConfirmation: false,
    attrs: { box: { x: 0, y: 0, w, h }, hull: [vec(0, 0), vec(w, 0), vec(w, h), vec(0, h)], hint, art: [] },
    place: defaultPlacement({ taxonomy, sides }, category, WHOLE, stated(null)),
  };
}

/** Judges a part beside a 300 px tall body, so the drawn monster is 300 px tall. */
async function pick(p: Part<PaperAttrs>, suffix: string, s = settings()): Promise<Pick> {
  const ctx = { frame: { view: stated("front") }, parent: null, children: [], parts: [part("scale", "body", 150, 300, "blocky"), p] };
  const { options, excluded } = await judge(p, s, ctx);
  const all = [...options, ...excluded.map((e) => e.option)];
  return { part: p, option: all.find((o) => o.id === suffix)! };
}

const HEADLINE = /^Glues together · needs (\d+) (sheet|sheets) of A4 · about (\d+) min$/;

describe("verdict", () => {
  it("says a one-net plan glues together on 1 sheet, with the plan's minutes", async () => {
    const plan = planOf([await pick(part("body", "body", 150, 300, "blocky"), "box")]);
    const v = verdict(plan, settings());
    expect(v).toEqual({ ok: true, headline: `Glues together · needs 1 sheet of A4 · about ${plan.totals.minutes} min`, reasons: [] });
  });

  it("states the packed sheet count, in the plural above 1", async () => {
    const plan = planOf([
      await pick(part("body", "body", 150, 300, "blocky"), "box"),
      await pick(part("head", "head", 150, 120, "blocky"), "box"),
      await pick(part("tail", "tail", 300, 90, "thin"), "box"),
    ]);
    const v = verdict(plan, settings());
    const [, n, word, m] = v.headline.match(HEADLINE)!;
    expect(Number(n)).toBe(layoutSheets(plan).length);
    expect(Number(n)).toBeGreaterThan(1);
    expect(word).toBe("sheets");
    expect(Number(m)).toBe(plan.totals.minutes);
  });

  it("won't glue a monster scaled to 30 cm, because its body does not fit a sheet", async () => {
    const tall = settings({ heightCm: 30 as PaperSettings["heightCm"] });
    const plan = planOf([await pick(part("body", "body", 150, 300, "blocky"), "box", tall)]);
    expect(verdict(plan, tall)).toEqual({ ok: false, headline: WONT_GLUE, reasons: ["body: too big for one sheet of A4"] });
  });

  it("won't glue when the sheets needed exceed the teacher's limit", async () => {
    const body = await pick(part("body", "body", 150, 300, "blocky"), "box");
    const head = await pick(part("head", "head", 180, 150, "blocky"), "box");
    const plan = planOf([body, head]);
    const needed = layoutSheets(plan).length;
    expect(needed).toBeGreaterThan(1);
    expect(verdict(plan, settings({ sheetLimit: 1 }))).toEqual({
      ok: false,
      headline: WONT_GLUE,
      reasons: [`needs ${needed} sheets of A4, more than the limit of 1`],
    });
  });

  it("gives one reason per failed check, closure before fit before attachment", async () => {
    const body = await pick(part("body", "body", 150, 300, "blocky"), "box", settings({ heightCm: 20 }));
    const horn = await pick(part("horn", "horn", 90, 120, "pointy"), "pyramid");
    const arm = await pick(part("arm", "arm", 150, 60, "blocky"), "box");
    const open = { ...horn, option: { ...horn.option, payload: { ...horn.option.payload!, tabs: horn.option.payload!.tabs.slice(1) } } };
    const loose = { ...arm, option: { ...arm.option, payload: { ...arm.option.payload!, attach: { join: "none", label: "" } } } };
    const v = verdict(planOf([body, open, loose]), settings({ heightCm: 20 }));
    expect(v.ok).toBe(false);
    expect(v.reasons).toEqual(["horn: the net does not close up", "body: too big for one sheet of A4", "arm: nothing glues it to the monster"]);
  });

  it("does not ask the body to attach to anything, and asks for a body when there is none", async () => {
    const body = await pick(part("body", "body", 150, 300, "blocky"), "box");
    const free = { ...body, option: { ...body.option, payload: { ...body.option.payload!, attach: { join: "none", label: "" } } } };
    expect(verdict(planOf([free]), settings()).ok).toBe(true);
    const horn = await pick(part("horn", "horn", 90, 120, "pointy"), "pyramid");
    expect(verdict(planOf([horn]), settings()).reasons).toEqual(["Draw a body first"]);
  });
});

describe("layoutSheets", () => {
  it("places every chosen net once and leaves skipped parts off the sheets", async () => {
    const plan = planOf([
      await pick(part("body", "body", 150, 300, "blocky"), "box"),
      await pick(part("horn", "horn", 90, 120, "pointy"), "pyramid"),
      await pick(part("tail", "tail", 300, 90, "thin"), "skip"),
    ]);
    const placed = layoutSheets(plan).flatMap((s) => s.placements.map((p) => p.partId));
    expect(placed.sort()).toEqual(["body", "horn"]);
  });
});

describe("age band", () => {
  it.each([1, 2, 3, 4, 5] as Skill[])("ages band %i: a body box at 10 cm fits one sheet", async (ageBand) => {
    const s = settings({ ageBand });
    const plan = planOf([await pick(part("body", "body", 150, 300, "blocky"), "box", s)]);
    expect(verdict(plan, s).ok).toBe(true);
  });
});
