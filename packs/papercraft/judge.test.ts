import { describe, expect, it } from "vitest";
import type { Part, Skill } from "../../core/types";
import { defaultPlacement, stated, WHOLE } from "../../core/vision";
import { bounds, vec } from "./geometry";
import { judge, SMALL_FACES, TOO_BIG } from "./judge";
import { sides, taxonomy } from "./taxonomy";
import type { PaperAttrs, PaperSettings, PartTool, ShapeHint } from "./types";

const settings = (ageBand: Skill = 3, heightCm: PaperSettings["heightCm"] = 10): PaperSettings => ({
  ageBand,
  heightCm,
  sheetLimit: 5,
});

function part(category: PartTool, w: number, h: number, hint: ShapeHint, id = `${category}-1`): Part<PaperAttrs> {
  const hull = [vec(0, 0), vec(w, 0), vec(w, h), vec(0, h)];
  return {
    id,
    category,
    label: category,
    confidence: 1,
    needsConfirmation: false,
    attrs: { box: { x: 0, y: 0, w, h }, hull, hint, art: [] },
    place: defaultPlacement({ taxonomy, sides }, category, WHOLE, stated(null)),
  };
}

/** A part judged beside a 300 px tall body, so the drawn monster is 300 px tall. */
const beside = (p: Part<PaperAttrs>) => ({ frame: { view: stated("front") }, parent: null, children: [], parts: [part("body", 150, 300, "blocky", "scale"), p] });
const judged = (p: Part<PaperAttrs>, s = settings()) => judge(p, s, beside(p));

const costs = async (p: Part<PaperAttrs>, s = settings()) => {
  const { options, excluded } = await judged(p, s);
  return Object.fromEntries([...options, ...excluded.map((e) => e.option)].map((o) => [o.id, o.cost]));
};

describe("options and simplification cost", () => {
  it("never offers skip for the body, and scores a blocky body box 0, hexagon prism 2, flat 4", async () => {
    expect(await costs(part("body", 150, 300, "blocky"))).toEqual({ box: 0, hexprism: 2, flat: 4 });
  });

  it("scores a pointy horn pyramid 0, triangle prism 2, flat 4, skip 10", async () => {
    expect(await costs(part("horn", 90, 120, "pointy"), settings(5))).toEqual({ pyramid: 0, triprism: 2, flat: 4, skip: 10 });
  });

  it("scores a round head hexagon prism 0, a flat cut-out that keeps its curve 3 and a box that loses it 4, and a thin tail flat 0", async () => {
    expect(await costs(part("head", 150, 120, "round"))).toEqual({ box: 4, hexprism: 0, flat: 3, skip: 10 });
    expect(await costs(part("tail", 300, 70, "thin"))).toEqual({ box: 2, hexprism: 2, flat: 0, skip: 10 });
  });

  it("offers an eye only flat (cost 0) or skip, whatever its hint", async () => {
    expect(await costs(part("eye", 90, 90, "round"))).toEqual({ flat: 0, skip: 10 });
  });

  it("gives skip no net, no minutes and the skip cost", async () => {
    const { options } = await judged(part("wing", 150, 100, "pointy"), settings());
    expect(options.find((o) => o.tier === "skip")).toMatchObject({ payload: null, minutes: 0, cost: 10 });
  });
});

describe("contract shape", () => {
  const tools = taxonomy.map((c) => c.id as PartTool);
  it.each(tools)("%s: 2 to 4 options, allowed tiers, unique ids, integer cost and minutes, skill 1-5", async (tool) => {
    for (const ageBand of [1, 3, 5] as Skill[]) {
      const { options, excluded } = await judged(part(tool, 120, 150, "round"), settings(ageBand));
      const all = [...options, ...excluded.map((e) => e.option)];
      const allowed = taxonomy.find((c) => c.id === tool)!.tiers;
      expect(all.length).toBeGreaterThanOrEqual(2);
      expect(all.length).toBeLessThanOrEqual(4);
      expect(new Set(all.map((o) => o.id)).size).toBe(all.length);
      for (const o of all) {
        expect(allowed).toContain(o.tier);
        expect(Number.isInteger(o.cost) && o.cost >= 0).toBe(true);
        expect(Number.isInteger(o.minutes) && o.minutes >= 0).toBe(true);
        expect(o.skill).toBeGreaterThanOrEqual(1);
        expect(o.skill).toBeLessThanOrEqual(5);
      }
      expect(excluded.every((e) => e.reason.length > 0)).toBe(true);
    }
  });
});

describe("size", () => {
  it("maps the whole drawn monster's height to the monster height and scales every part the same", async () => {
    const body = await judged(part("body", 150, 300, "blocky"), settings(3, 10));
    const head = await judged(part("head", 120, 90, "blocky"), settings(3, 10));
    const front = (o: (typeof body.options)[number]) => bounds(o.payload!.faces.find((f) => f.front)!.poly);
    expect(front(body.options.find((o) => o.id === "box")!)).toMatchObject({ w: 50, h: 100 });
    expect(front(head.options.find((o) => o.id === "box")!)).toMatchObject({ w: 40, h: 30 });
  });
});

describe("small faces", () => {
  it("grows a fold net whose faces are under the age band's minimum, depth first, and charges the growth", async () => {
    const leg = part("leg", 30, 90, "blocky");
    const deep = (await judged(leg, settings(1))).options.find((o) => o.id === "box")!;
    expect(deep.payload!.spec).toMatchObject({ shape: "box", w: 10, h: 30, d: 25 });
    expect(deep.cost).toBe(0);
    const horn = part("horn", 30, 30, "pointy");
    const young = await judged(horn, settings(1));
    expect(young.excluded).toEqual([]);
    const pyramid = young.options.find((o) => o.id === "pyramid")!;
    expect(pyramid.payload!.spec).toMatchObject({ shape: "pyramid", base: 25, height: 25 });
    expect(pyramid.cost).toBe(Math.round(2 * Math.log2(2.5)));
    expect(young.options.find((o) => o.id === "flat")!.payload!.spec).toMatchObject({ shape: "cutout" });
    expect(SMALL_FACES).toBe("faces too small for this age; make the monster bigger");
  });
});

describe("too big for one sheet", () => {
  it("excludes a 20 cm blocky body's fold nets with the exact reason and keeps the flat cut-out", async () => {
    const { options, excluded } = await judged(part("body", 150, 300, "blocky"), settings(3, 20));
    expect(excluded.map((e) => [e.option.id, e.reason])).toEqual([
      ["box", TOO_BIG],
      ["hexprism", TOO_BIG],
    ]);
    expect(TOO_BIG).toBe("too big for one sheet; pick a smaller monster");
    expect(options.map((o) => o.id)).toEqual(["flat"]);
  });

  it("keeps the same body's box at 10 cm, where it fits", async () => {
    const { options, excluded } = await judged(part("body", 150, 300, "blocky"), settings(3, 10));
    expect(excluded.map((e) => e.option.id)).not.toContain("box");
    expect(options.map((o) => o.id)).toContain("box");
  });
});

describe("minutes", () => {
  it("estimates a 50 mm square eye glued flat on at ages 5-6 as 2 minutes: its outline at 4 mm/s and no tab", async () => {
    const { options } = await judged(part("eye", 150, 150, "blocky"), settings(1));
    const flat = options.find((o) => o.tier === "flat")!;
    expect(flat.payload!.tabs).toEqual([]);
    expect(flat.minutes).toBe(Math.ceil((4 * 50) / 4 / 60 + 1));
    expect(flat.minutes).toBe(2);
    expect(flat.steps.join(" ")).toContain("estimated");
  });
});
