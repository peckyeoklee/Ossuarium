import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/engine";
import { stated, toParts } from "../../../core/vision";
import pack, { drawings, strokeAdapter, type Tier } from "../../../packs/papercraft";
import { LESSON } from "./flow";
import { OPEN, pickLesson, solve } from "./solve";

const lessons = Array.from({ length: LESSON.max - LESSON.min + 1 }, (_, i) => LESSON.min + i);

async function sweep(id: string) {
  const seeded = drawings.find((d) => d.id === id)!;
  const read = { frame: { view: stated("front") }, parts: toParts((await strokeAdapter.dissect(seeded.drawing)).parts) };
  const outcome = await solve(read, seeded.settings, true);
  if (outcome.kind !== "planned") throw new Error(`${id}: ${outcome.kind}`);
  return { seeded, read, outcome, picks: lessons.map((minutes) => ({ minutes, picked: pickLesson(outcome, seeded.settings, minutes) })) };
}

describe.each(drawings.map((d) => d.id))("lesson slider on seeded monster %s", (id) => {
  it("changes the tier of at least 3 parts across 10 to 90 minutes (Req 5.3)", async () => {
    const { picks } = await sweep(id);
    const tiers = new Map<string, Set<Tier>>();
    for (const { picked } of picks) {
      if (picked.kind !== "planned") continue;
      for (const c of picked.plan.chosen) tiers.set(c.part.id, (tiers.get(c.part.id) ?? new Set()).add(c.option.tier));
    }
    const changed = [...tiers].filter(([, seen]) => seen.size > 1).map(([partId]) => partId);
    expect(changed.length).toBeGreaterThanOrEqual(3);
  });

  it("moves along the frontier to the same plan a fresh solve gives at that length (Req 5.2)", async () => {
    const { seeded, read, picks } = await sweep(id);
    const session = createSession(pack, seeded.settings);
    session.setDissection(read, { seeded: true });
    for (const { minutes, picked } of picks) {
      const fresh = await session.plan({ budget: OPEN, minutes, skill: seeded.settings.ageBand });
      expect(picked.kind).toBe(fresh.kind);
      if (fresh.kind === "planned" && picked.kind === "planned") {
        expect(picked.plan).toEqual(fresh.plan);
        expect(picked.verdict).toEqual(fresh.verdict);
      }
    }
  });

  it("glues together at the monster's stated lesson length", async () => {
    const { seeded, picks } = await sweep(id);
    const at = picks.find((p) => p.minutes === seeded.minutes)!.picked;
    expect(at.kind === "planned" && at.verdict.ok).toBe(true);
  });
});
