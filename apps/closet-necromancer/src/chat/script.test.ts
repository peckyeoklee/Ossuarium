import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readSample, readWitch } from "../reading";
import { samplePhotos } from "../samples";
import { solve } from "../solve";
import { hear, hearBudget, hearMaxMakes, hearSkill } from "./intent";
import { PlanCard } from "./PlanCard";
import { initial, reduce, type ChatEvent, type ChatState, type Snapshot } from "./script";
import { ShopCard } from "./ShopCard";

const run = (events: ChatEvent[], s: ChatState = initial()) => events.reduce(reduce, s);
const lastPlan = (s: ChatState): Snapshot => {
  const w = [...s.log].reverse().find((m) => m.widget?.kind === "plan")?.widget;
  if (w?.kind !== "plan") throw new Error("no plan posted");
  return w.at;
};
const typed = (s: ChatState, text: string) => reduce(s, { type: "say", text, actions: hear(text, s).actions });

describe("the Necromancer's conversation", () => {
  it("photo, skill, budget, reading, unsure part, owned, plan: no time questions on the way", async () => {
    const reading = await readSample(samplePhotos.find((s) => s.id === "witch-stairs")!);
    let s = run([{ type: "photo", url: "x", label: "This one" }]);
    expect(s.stage).toBe("skill");
    s = run([{ type: "tap", label: "3", actions: [{ type: "skill", skill: 3 }] }], s);
    expect(s.stage).toBe("budget");
    s = run([{ type: "readDone", reading }, { type: "tap", label: "$100", actions: [{ type: "budget", cents: 10000 }] }], s);
    // the bracelet was read at 0.4: the Necromancer asks about it
    expect(s.stage).toBe("unsure");
    expect(s.queue).toEqual(["bracelet"]);
    s = typed(s, "no");
    expect(s.reading!.parts.map((p) => p.id)).not.toContain("bracelet");
    expect(s.stage).toBe("owned");
    s = run([{ type: "quiet", actions: [{ type: "own", partId: "sandals", owned: true }] }, { type: "ownedDone" }], s);
    expect(s.stage).toBe("plan");
    const { plan } = solve(lastPlan(s).reading, lastPlan(s).choices);
    expect(plan.parts.find((r) => r.partId === "sandals")).toMatchObject({ status: "chosen", option: { tier: "own", cost: 0 } });
    expect(plan.verdict).toMatch(/^Costume for \$/);
    const said = s.log.map((m) => m.text).join(" ");
    expect(said).not.toMatch(/hour|minute|deadline|evening|event date/i);
  });

  it("typed changes re-plan: want, own, budget, skill, maxMakes", async () => {
    const reading = await readWitch();
    let s = run([
      { type: "photo", url: "", label: "witch" },
      { type: "tap", label: "3", actions: [{ type: "skill", skill: 3 }] },
      { type: "tap", label: "No limit", actions: [{ type: "budget", cents: null }] },
      { type: "readDone", reading },
    ]);
    s = typed(s, "yes"); // the broom
    s = reduce(s, { type: "ownedDone" });
    expect(s.stage).toBe("plan");
    s = typed(s, "I'd rather make the broom");
    expect(s.choices.want).toEqual({ broom: "build" });
    s = typed(s, "I have the boots");
    expect(s.choices.own).toEqual(["boots"]);
    s = typed(s, "budget $40");
    expect(s.choices.budget).toBe(4000);
    s = typed(s, "at most 1 make");
    expect(s.choices.maxMakes).toBe(1);
    const { plan } = solve(lastPlan(s).reading, lastPlan(s).choices);
    expect(plan.parts.filter((r) => r.status === "chosen" && r.option.kind === "recipe").length).toBeLessThanOrEqual(1);
    expect(plan.overage).toBeGreaterThan(0);
  });

  it("hears budgets, skills and make caps, and nothing about time", () => {
    expect(hearBudget("$80", false)).toBe(8000);
    expect(hearBudget("no limit", true)).toBeNull();
    expect(hearSkill("skill 4", false)).toBe(4);
    expect(hearMaxMakes("at most 2 makes")).toBe(2);
    expect(hearMaxMakes("no making")).toBe(0);
    expect(hearMaxMakes("2 hours a night")).toBeUndefined();
  });

  it("renders the plan and the shopping list for every sample, with evidence and no estimate", async () => {
    for (const reading of [await readWitch(), ...(await Promise.all(samplePhotos.map(readSample)))]) {
      const at: Snapshot = { reading, choices: { skill: 3, own: [], want: {}, confirmed: reading.parts.map((p) => p.id) }, listings: {} };
      const plan = renderToStaticMarkup(createElement(PlanCard, { at, active: true, dispatch: () => {} }));
      const shop = renderToStaticMarkup(createElement(ShopCard, { at, active: true, dispatch: () => {} }));
      expect(plan).toContain("Costume for $");
      expect(plan).toContain("replayed");
      expect(shop).toContain("seeded");
      expect(plan + shop).not.toMatch(/estimate|minutes|hours/i);
    }
  });
});
