import { describe, expect, it } from "vitest";
import { layoutSheets, NO_BODY, paperVerdict, WONT_GLUE } from "../../../packs/papercraft";
import { allDrawings, planSample } from "./testing";

const ids = allDrawings.map((d) => d.id);

describe("paper build from an engine plan", () => {
  it.each(ids)("%s glues together at its own age band and height", (id) => {
    const { build } = planSample(id);
    const v = paperVerdict(build);
    expect(v.reasons).toEqual([]);
    expect(v.ok).toBe(true);
    expect(v.headline).toMatch(/^Glues together · prints on \d+ sheets? of A4$/);
    expect(v.sheets).toBe(layoutSheets(build).length);
  });

  it.each(ids)("%s: every recipe the engine chose gets one net, and nothing else does", (id) => {
    const { plan, build } = planSample(id, { skill: 5 });
    const made = plan.parts.flatMap((r) => (r.status === "chosen" && r.option.kind === "recipe" ? [r.partId] : []));
    expect(build.made.map((m) => m.part.id).sort()).toEqual(made.sort());
    const placed = layoutSheets(build).flatMap((s) => s.placements.map((p) => p.partId));
    expect(placed.sort()).toEqual(made.sort());
  });

  it("maxMakes 2 leaves two nets on the sheets; the rest become craft supplies with a glue-on step", () => {
    const { plan, build } = planSample("bat-winged-box", { skill: 5, maxMakes: 2 });
    expect(build.made).toHaveLength(2);
    expect(build.bought.length).toBe(plan.parts.length - 2);
    for (const b of build.bought) expect(build.steps.find((s) => s.partId === b.part.id)!.text).toMatch(/glue the /);
  });

  it("a round body at ages 5–6 is bought as a foam ball (a hexagon prism needs ages 9–10), so it is not printed", () => {
    const { plan, build } = planSample("one-eyed-monster", { skill: 1 });
    const body = plan.parts.find((r) => r.partId === "body-1")!;
    expect(body.status === "chosen" && body.option.id).toBe("buy-foam-ball");
    expect(build.made.some((m) => m.part.id === "body-1")).toBe(false);
  });

  it("won't glue a monster scaled to 40 cm: the body no longer fits a sheet", () => {
    const { build } = planSample("bat-winged-box", { skill: 5, heightMm: 400 });
    const v = paperVerdict(build);
    expect(v.ok).toBe(false);
    expect(v.headline).toBe(WONT_GLUE);
    expect(v.reasons.some((r) => /too big for one sheet of A4/.test(r))).toBe(true);
  });

  it("asks for a body when there is none", () => {
    const { build } = planSample("bat-winged-box", { skill: 5 });
    const noBody = { ...build, parts: build.parts.filter((p) => p.category !== "body"), made: build.made.filter((m) => m.part.category !== "body") };
    expect(paperVerdict(noBody).reasons).toEqual([NO_BODY]);
  });

  it("verdict counts parts to make and supplies to buy, and shows unpriced as no price found", () => {
    const { plan } = planSample("one-eyed-monster", { skill: 1 });
    expect(plan.verdict).toMatch(/^\d+ parts? to cut and fold/);
    expect(plan.verdict).toContain("no price found");
    expect(plan.verdict).toMatch(/craft suppl/);
    expect(plan.verdict).not.toMatch(/\$/);
  });

  it("build steps carry no time estimates", () => {
    for (const id of ids) for (const s of planSample(id).build.steps) expect(s.text).not.toMatch(/\bmins?\b|\bhrs?\b/i);
  });
});
