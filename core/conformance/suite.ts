import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSession } from "../engine";
import type { AnyPack, Fixture } from "../pack";
import { subPlanProblems } from "../subplan";
import type { Option } from "../types";
import { toParts } from "../vision";
import { caseArb, packPartsArb } from "./generators";
import { laws } from "./laws";

export const EXAMPLE_PACK = "_example";

export async function loadPack(id: string): Promise<AnyPack> {
  const mod =
    id === EXAMPLE_PACK ? await import("./__fixtures__/example-pack") : await import(`../../packs/${id}/index.ts`);
  return mod.default;
}

async function judgeFixture(pack: AnyPack, fixture: Fixture<unknown, unknown>) {
  return Promise.all(
    toParts(fixture.parts).map(async (part) => ({ part, ...(await pack.judge(part, fixture.settings)) })),
  );
}

function optionProblems(o: Option<string, unknown>, allowed: readonly string[]): string[] {
  return [
    allowed.includes(o.tier) ? null : `tier "${o.tier}" is not allowed`,
    Number.isInteger(o.cost) && o.cost >= 0 ? null : `cost ${o.cost} is not an integer >= 0`,
    Number.isInteger(o.minutes) && o.minutes >= 0 ? null : `minutes ${o.minutes} is not an integer >= 0`,
    Number.isInteger(o.skill) && o.skill >= 1 && o.skill <= 5 ? null : `skill ${o.skill} is not 1 to 5`,
  ]
    .filter((p) => p !== null)
    .map((p) => `${o.id}: ${p}`);
}

async function planFixture(pack: AnyPack, fixture: Fixture<unknown, unknown>, minutes: number) {
  const session = createSession(pack, fixture.settings);
  session.setParts(toParts(fixture.parts), { seeded: true });
  for (const p of session.parts()) if (p.needsConfirmation) session.confirm(p.id);
  return session.plan({ budget: fixture.budget, minutes, skill: fixture.skill });
}

export function conformance(pack: AnyPack): void {
  describe(`pack "${pack.id}" conformance`, () => {
    describe("3.1 generated part lists satisfy engine-core Requirement 5", () => {
      it.each(laws)("$name", (law) => {
        fc.assert(
          fc.property(caseArb(packPartsArb(pack)), (c) => {
            expect(law.check(c)).toBeNull();
          }),
          { numRuns: 60 },
        );
      });
    });

    describe.each(pack.fixtures.map((f) => [f.id, f] as const))("fixture %s", (_, fixture) => {
      it("3.2 judges every part to 2-4 options in allowed tiers with integer cost and minutes and skill 1-5", async () => {
        const problems = (await judgeFixture(pack, fixture)).flatMap((j) => {
          const allowed = pack.taxonomy.find((c) => c.id === j.part.category)?.tiers ?? [];
          const all = [...j.options, ...j.excluded.map((e) => e.option)];
          const count = all.length >= 2 && all.length <= 4 ? [] : [`${j.part.id}: ${all.length} options`];
          return [...count, ...all.flatMap((o) => optionProblems(o, allowed))];
        });
        expect(problems).toEqual([]);
      });

      it("3.3 gives every excluded option a reason", async () => {
        const blank = (await judgeFixture(pack, fixture)).flatMap((j) =>
          j.excluded.filter((e) => e.reason.trim() === "").map((e) => e.option.id),
        );
        expect(blank).toEqual([]);
      });

      it("3.4 keeps option ids unique within each part", async () => {
        const dupes = (await judgeFixture(pack, fixture)).flatMap((j) => {
          const ids = [...j.options, ...j.excluded.map((e) => e.option)].map((o) => o.id);
          return ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `${j.part.id}: ${id}`);
        });
        expect(dupes).toEqual([]);
      });

      it("3.6 plans at its stated settings with an ok verdict", async () => {
        const out = await planFixture(pack, fixture, fixture.minutes);
        expect(out).toMatchObject({ kind: "planned", verdict: { ok: true } });
      });

      it("3.6 is infeasible with a reason at 25% of its stated minutes", async () => {
        const out = await planFixture(pack, fixture, Math.floor(fixture.minutes * 0.25));
        expect(out).toMatchObject({ kind: "infeasible", result: { reasons: expect.arrayContaining([expect.any(String)]) } });
      });
    });

    it("3.5 names an existing pack and plan in every sub-plan reference", async () => {
      const ids = [...new Set(Object.values(pack.subPlans ?? {}).map((r) => r.pack))];
      const loaded = await Promise.all(ids.map((id) => loadPack(id).then((p) => [id, p] as const, () => null)));
      expect(subPlanProblems(pack, Object.fromEntries(loaded.filter((e) => e !== null)))).toEqual([]);
    });
  });
}
