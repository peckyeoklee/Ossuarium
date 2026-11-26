import type { Fixture } from "../../../core/pack";
import type { Constraints, DissectedPart, Option, Part, Skill } from "../../../core/types";
import { judge, objective } from "../judge";
import { PART_TOOLS } from "../taxonomy";
import type { PaperAttrs, PaperPlan, PaperSettings, PartTool, Payload, Tier } from "../types";

type PaperOption = Option<Tier, Payload>;
export interface Pick {
  part: Part<PaperAttrs>;
  option: PaperOption;
}

export function planOf(picks: readonly Pick[], seeded = false): PaperPlan {
  const byTier: PaperPlan["byTier"] = {};
  for (const { part, option } of picks) (byTier[option.tier] ??= []).push(part.id);
  const cost = picks.reduce((s, p) => s + p.option.cost, 0);
  return {
    packId: "papercraft",
    seeded,
    chosen: picks.map((p) => ({ ...p, explain: [] })),
    byTier,
    steps: picks.flatMap(({ part, option }) =>
      option.steps.map((text) => ({ partId: part.id, text, skill: option.skill, minutes: option.minutes })),
    ),
    excluded: [],
    totals: {
      cost,
      costLabel: objective.format(cost),
      minutes: picks.reduce((s, p) => s + p.option.minutes, 0),
      maxSkill: picks.reduce<Skill>((s, p) => (p.option.skill > s ? p.option.skill : s), 1),
    },
  };
}

export const confirmed = (parts: readonly DissectedPart<PaperAttrs>[]): Part<PaperAttrs>[] =>
  parts
    .map((p) => ({ ...p, needsConfirmation: false }))
    .sort((a, b) => PART_TOOLS.indexOf(a.category as PartTool) - PART_TOOLS.indexOf(b.category as PartTool));

interface Best {
  choice: number[];
  cost: number;
  minutes: number;
}

function better(a: Best | null, b: Best | null): Best | null {
  if (!a) return b;
  if (!b) return a;
  return b.cost < a.cost || (b.cost === a.cost && b.minutes < a.minutes) ? b : a;
}

export function cheapest(options: readonly PaperOption[][], limits: Constraints): number[] | null {
  const walk = (i: number, choice: number[], cost: number, minutes: number): Best | null => {
    if (cost > limits.budget || minutes > limits.minutes) return null;
    if (i === options.length) return { choice, cost, minutes };
    return options[i]!.reduce<Best | null>(
      (best, o, j) => (o.skill <= limits.skill ? better(best, walk(i + 1, [...choice, j], cost + o.cost, minutes + o.minutes)) : best),
      null,
    );
  };
  return walk(0, [], 0, 0)?.choice ?? null;
}

export async function planFixture(
  fixture: Fixture<PaperAttrs, PaperSettings>,
  minutes = fixture.minutes,
): Promise<PaperPlan | null> {
  const parts = confirmed(fixture.parts);
  const judged = await Promise.all(parts.map((p) => judge(p, fixture.settings)));
  const choice = cheapest(
    judged.map((j) => j.options),
    { budget: fixture.budget, minutes, skill: fixture.skill },
  );
  if (!choice) return null;
  return planOf(
    parts.map((part, i) => ({ part, option: judged[i]!.options[choice[i]!]! })),
    true,
  );
}
