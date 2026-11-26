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

function part(category: PartTool, w: number, h: number, hint: ShapeHint, bodyHeightPx = 300): Part<PaperAttrs> {
  const hull = [vec(0, 0), vec(w, 0), vec(w, h), vec(0, h)];
  return {
    id: `${category}-1`,
    category,
    label: category,
    confidence: 1,
    needsConfirmation: false,
    attrs: { box: { x: 0, y: 0, w, h }, hull, hint, art: [], bodyHeightPx },
    place: defaultPlacement({ taxonomy, sides }, category, WHOLE, stated(null)),
  };
}

const costs = async (p: Part<PaperAttrs>, s = settings()) => {
  const { options, excluded } = await judge(p, s);
  return Object.fromEntries([...options, ...excluded.map((e) => e.option)].map((o) => [o.id, o.cost]));
};

describe("options and simplification cost", () => {
  it("never offers skip for the body, and scores a blocky body box 0, hexagon prism 2, flat 4", async () => {
    expect(await costs(part("body", 150, 300, "blocky"))).toEqual({ box: 0, hexprism: 2, flat: 4 });
  });

  it("scores a pointy horn pyramid 0, triangle prism 2, flat 4, skip 10", async () => {
    expect(await costs(part("horn", 90, 120, "pointy"), settings(5))).toEqual({ pyramid: 0, triprism: 2, flat: 4, skip: 10 });
  });

  it("scores a round head hexagon prism 0 and a thin tail flat 0", async () => {
    expect(await costs(part("head", 150, 120, "round"))).toEqual({ box: 2, hexprism: 0, flat: 4, skip: 10 });
    expect(await costs(part("tail", 300, 70, "thin"))).toEqual({ box: 2, hexprism: 2, flat: 0, skip: 10 });
  });

  it("offers an eye only flat (cost 0) or skip, whatever its hint", async () => {
    expect(await costs(part("eye", 90, 90, "round"))).toEqual({ flat: 0, skip: 10 });
  });

  it("gives skip no net, no minutes and the skip cost", async () => {
    const { options } = await judge(part("wing", 150, 100, "pointy"), settings());
    expect(options.find((o) => o.tier === "skip")).toMatchObject({ payload: null, minutes: 0, cost: 10 });
  });
});

describe("contract shape", () => {
  const tools = taxonomy.map((c) => c.id as PartTool);
  it.each(tools)("%s: 2 to 4 options, allowed tiers, unique ids, integer cost and minutes, skill 1-5", async (tool) => {
    for (const ageBand of [1, 3, 5] as Skill[]) {
      const { options, excluded } = await judge(part(tool, 120, 150, "round"), settings(ageBand));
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
  it("maps the body's drawn height to the monster height and scales other parts the same", async () => {
    const body = await judge(part("body", 150, 300, "blocky"), settings(3, 10));
    const head = await judge(part("head", 120, 90, "blocky"), settings(3, 10));
    const front = (o: (typeof body.options)[number]) => bounds(o.payload!.faces.find((f) => f.front)!.poly);
    expect(front(body.options.find((o) => o.id === "box")!)).toMatchObject({ w: 50, h: 100 });
    expect(front(head.options.find((o) => o.id === "box")!)).toMatchObject({ w: 40, h: 30 });
  });
});

describe("small faces", () => {
  it("excludes fold options whose faces are under the age band's minimum, with the exact reason", async () => {
    const horn = part("horn", 60, 90, "pointy");
    const young = await judge(horn, settings(1));
    expect(young.excluded.map((e) => [e.option.id, e.reason])).toEqual([
      ["pyramid", SMALL_FACES],
      ["triprism", SMALL_FACES],
      ["flat", SMALL_FACES],
    ]);
    expect(SMALL_FACES).toBe("faces too small for this age; make the monster bigger");
    const adult = await judge(horn, settings(5));
    expect(adult.excluded).toEqual([]);
  });
});

describe("too big for one sheet", () => {
  it("excludes a 20 cm blocky body's fold nets with the exact reason and keeps the flat cut-out", async () => {
    const { options, excluded } = await judge(part("body", 150, 300, "blocky"), settings(3, 20));
    expect(excluded.map((e) => [e.option.id, e.reason])).toEqual([
      ["box", TOO_BIG],
      ["hexprism", TOO_BIG],
    ]);
    expect(TOO_BIG).toBe("too big for one sheet; pick a smaller monster");
    expect(options.map((o) => o.id)).toEqual(["flat"]);
  });

  it("keeps the same body's box at 10 cm, where it fits", async () => {
    const { options, excluded } = await judge(part("body", 150, 300, "blocky"), settings(3, 10));
    expect(excluded).toEqual([]);
    expect(options.map((o) => o.id)).toContain("box");
  });
});

describe("minutes", () => {
  it("estimates a 50 mm square flat eye at ages 5-6 as 3 minutes, and says it is estimated", async () => {
    const { options } = await judge(part("eye", 150, 150, "blocky"), settings(1));
    const flat = options.find((o) => o.tier === "flat")!;
    const base = 50;
    const depth = 12;
    const tabOuter = base - 2 * depth + 2 * depth * Math.SQRT2;
    const seconds = (4 * base - base + tabOuter) / 4 + 25;
    expect(flat.minutes).toBe(Math.ceil(seconds / 60 + 1));
    expect(flat.minutes).toBe(3);
    expect(flat.steps.join(" ")).toContain("estimated");
  });
});
