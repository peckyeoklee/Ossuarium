import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/engine";
import pack, { lanternWitch, type CostumePlan } from "../../../packs/costume";
import { daysUntil, isoDatePlus, schedule, shoppingList } from "./shopping";

async function plan(): Promise<CostumePlan> {
  const session = createSession(pack, lanternWitch.settings);
  session.setDissection(lanternWitch, { seeded: true });
  for (const p of session.parts()) if (p.needsConfirmation) session.confirm(p.id);
  const out = await session.plan({ budget: 9000, minutes: lanternWitch.minutes, skill: 3 });
  if (out.kind !== "planned") throw new Error(out.kind);
  return out.plan;
}

describe("shopping list", () => {
  it("lists each material once, in whole packs, never cheaper than what the plan uses", async () => {
    const p = await plan();
    const lines = shoppingList(p);
    const ids = lines.map((l) => l.materialId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of lines) expect(l.packs * l.packQty).toBeGreaterThanOrEqual(l.qty);
    expect(lines.reduce((s, l) => s + l.cost, 0)).toBeGreaterThanOrEqual(p.totals.cost);
  });
});

describe("schedule", () => {
  it("keeps every step, puts orders first and stays within an evening unless one step is longer", async () => {
    const p = await plan();
    const evenings = schedule(p, 2);
    expect(evenings.flatMap((e) => e.steps)).toHaveLength(p.steps.length);
    for (const e of evenings) expect(e.minutes <= 120 || e.steps.length === 1).toBe(true);
    const buys = new Set(p.chosen.filter((c) => c.option.tier === "buy").map((c) => c.part.id));
    const order = evenings.flatMap((e) => e.steps).map((s) => buys.has(s.partId));
    expect(order.indexOf(false)).toBe(order.filter(Boolean).length);
  });
});

describe("dates", () => {
  it("counts whole days to the event", () => {
    const today = new Date(2026, 10, 26, 22, 30);
    expect(daysUntil(isoDatePlus(today, 6), today)).toBe(6);
    expect(daysUntil("2026-11-20", today)).toBe(0);
  });
});
