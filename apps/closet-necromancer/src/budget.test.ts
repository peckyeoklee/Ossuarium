import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/engine";
import { toParts } from "../../../core/vision";
import pack, { lanternWitch, type CostumeSettings } from "../../../packs/costume";
import { planForBudget, type CostumeSolved } from "./budget";

const settings = lanternWitch.settings;
const parts = toParts(lanternWitch.parts);
const minutes = settings.daysLeft * settings.hoursPerDay * 60;

async function solved(s: CostumeSettings = settings): Promise<CostumeSolved> {
  const session = createSession(pack, s);
  session.setDissection(lanternWitch, { seeded: true });
  for (const p of session.parts()) if (p.needsConfirmation) session.confirm(p.id);
  const out = await session.plan({ budget: Number.MAX_SAFE_INTEGER, minutes: s.daysLeft * s.hoursPerDay * 60, skill: 5 });
  if (out.kind !== "planned") throw new Error(`did not plan: ${out.kind}`);
  return out;
}

describe("budget slider on the lantern witch", () => {
  it("Req 6.2: at least 3 parts change tier across the budget slider", async () => {
    const s = await solved();
    const tiersAt = (budget: number) => {
      const out = planForBudget(s, settings, { budget, minutes, skill: 5 });
      return out.kind === "planned" ? new Map(out.plan.chosen.map((c) => [c.part.id, c.option.tier])) : null;
    };
    const max = s.frontier.points.at(-1)!.cost;
    const plans = Array.from({ length: 21 }, (_, k) => tiersAt(Math.round((max * k) / 20))).filter((p) => p !== null);
    const changed = parts.filter((p) => new Set(plans.map((m) => m.get(p.id))).size > 1);
    expect(changed.length).toBeGreaterThanOrEqual(3);
  });

  it("picks the fastest mix within the budget", async () => {
    const s = await solved();
    const tight = planForBudget(s, settings, { budget: 9000, minutes, skill: 5 });
    const roomy = planForBudget(s, settings, { budget: 15000, minutes, skill: 5 });
    if (tight.kind !== "planned" || roomy.kind !== "planned") throw new Error("did not plan");
    expect(tight.plan.totals.cost).toBeLessThanOrEqual(9000);
    expect(roomy.plan.totals.minutes).toBeLessThan(tight.plan.totals.minutes);
  });

  it("says how many evenings and flags placeholder prices", async () => {
    const out = planForBudget(await solved(), settings, { budget: lanternWitch.budget, minutes: lanternWitch.minutes, skill: 3 });
    if (out.kind !== "planned") throw new Error(`did not plan: ${out.kind}`);
    expect(out.verdict.headline).toMatch(/^Ready in \d+ evenings? for \$\d+\.\d\d \(placeholder prices\)$/);
    expect(pack.verdict(out.plan, { ...settings, daysLeft: 1 }).ok).toBe(false);
  });

  it("explains each part against the real time limit, not the chosen plan's own minutes", async () => {
    const out = planForBudget(await solved(), settings, { budget: 15000, minutes, skill: 5 });
    if (out.kind !== "planned") throw new Error(out.kind);
    const limits = out.plan.chosen.flatMap((c) => c.explain).flatMap((l) => [...l.matchAll(/> (\d+) min/g)].map((m) => Number(m[1])));
    expect(limits.every((n) => n === minutes)).toBe(true);
  });
});

describe("budget slider range", () => {
  it("never offers a budget whose only plans run past the time limit", async () => {
    const s = await solved();
    const tight = { ...settings, hoursPerDay: 1 };
    const limit = tight.daysLeft * tight.hoursPerDay * 60;
    const within = s.frontier.points.filter((p) => p.minutes <= limit);
    const cheapest = within[0]!.cost;
    const out = planForBudget(s, tight, { budget: cheapest, minutes: limit, skill: 5 });
    expect(out.kind).toBe("planned");
  });
});
