import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSession } from "../engine";
import type { AnyPack, Fixture } from "../pack";
import { subPlanProblems } from "../subplan";
import type { Option, Plan } from "../types";
import { checkTree, isUnsure, toParts } from "../vision";
import { caseArb, packPartsArb } from "./generators";
import { laws } from "./laws";

export const EXAMPLE_PACK = "_example";

export async function loadPack(id: string): Promise<AnyPack> {
  const mod =
    id === EXAMPLE_PACK ? await import("./__fixtures__/example-pack") : await import(`../../packs/${id}/index.ts`);
  return mod.default;
}

async function judgeFixture(pack: AnyPack, fixture: Fixture<unknown, unknown>) {
  const parts = toParts(fixture.parts);
  return Promise.all(
    parts.map(async (part) => {
      const parent = parts.find((p) => p.id === part.place.parent.value) ?? null;
      const children = parts.filter((p) => p.place.parent.value === part.id);
      return { part, ...(await pack.judge(part, fixture.settings, { frame: fixture.frame, parent, children, parts })) };
    }),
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
  session.setDissection(fixture, { seeded: true });
  for (const p of session.parts()) if (p.needsConfirmation) session.confirm(p.id);
  if (isUnsure(session.frame().view)) session.setView(fixture.frame.view.value);
  return session.plan({ budget: fixture.budget, minutes, skill: fixture.skill });
}

async function plannedFixture(pack: AnyPack, fixture: Fixture<unknown, unknown>): Promise<Plan<string, unknown, unknown>> {
  const out = await planFixture(pack, fixture, fixture.minutes);
  if (out.kind !== "planned") throw new Error(`${fixture.id} did not plan at its stated settings: ${out.kind}`);
  return out.plan;
}

function stepOrderProblems(plan: Plan<string, unknown, unknown>): string[] {
  const parentOf = new Map(plan.chosen.map((c) => [c.part.id, c.part.place.parent.value]));
  const first = new Map<string, number>();
  const last = new Map<string, number>();
  plan.steps.forEach((s, k) => {
    if (!first.has(s.partId)) first.set(s.partId, k);
    last.set(s.partId, k);
  });
  return [...first].flatMap(([id, at]) => {
    const late: string[] = [];
    for (let up = parentOf.get(id) ?? null; up !== null; up = parentOf.get(up) ?? null) {
      if ((last.get(up) ?? -1) > at) late.push(`${id} has a step before its ancestor ${up} is done`);
    }
    return late;
  });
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

      it("5.4 forms one tree whose views and sides are the pack's own", () => {
        expect(() => checkTree(fixture, pack)).not.toThrow();
      });

      it("5.4 keeps an option outside the omit tier for every part, so nothing is lost by force", async () => {
        const bare = (await judgeFixture(pack, fixture))
          .filter((j) => !j.options.some((o) => o.tier !== pack.omitTier))
          .map((j) => j.part.id);
        expect(bare).toEqual([]);
        expect((await plannedFixture(pack, fixture)).lost.filter((l) => l.forced)).toEqual([]);
      });

      it("5.4 gives mirror twins the same option", async () => {
        const { chosen } = await plannedFixture(pack, fixture);
        const optionOf = new Map(chosen.map((c) => [c.part.id, c.option.id]));
        const split = chosen
          .filter((c) => c.part.place.twin !== null && optionOf.get(c.part.place.twin) !== c.option.id)
          .map((c) => `${c.part.id}: ${c.option.id}, twin ${c.part.place.twin}: ${optionOf.get(c.part.place.twin!)}`);
        expect(split).toEqual([]);
      });

      it("5.4 orders steps parent before child", async () => {
        expect(stepOrderProblems(await plannedFixture(pack, fixture))).toEqual([]);
      });
    });

    it("3.5 names an existing pack and plan in every sub-plan reference", async () => {
      const ids = [...new Set(Object.values(pack.subPlans ?? {}).map((r) => r.pack))];
      const loaded = await Promise.all(ids.map((id) => loadPack(id).then((p) => [id, p] as const, () => null)));
      expect(subPlanProblems(pack, Object.fromEntries(loaded.filter((e) => e !== null)))).toEqual([]);
    });
  });
}
