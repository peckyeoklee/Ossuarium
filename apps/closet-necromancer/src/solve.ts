import { useEffect, useMemo, useState } from "react";
import { createSession, type Outcome, type Picked } from "../../../core/engine";
import type { DissectedPart, Frame } from "../../../core/types";
import pack, { type CostumeAttrs, type CostumeSettings, type Payload, type Tier } from "../../../packs/costume";
import { planForBudget, type CostumeSolved } from "./budget";
import type { Photo } from "./Witch";

export const OPEN = Number.MAX_SAFE_INTEGER;

export interface Reading {
  frame: Frame;
  parts: DissectedPart<CostumeAttrs>[];
  confirmed: ReadonlySet<string>;
  seeded: boolean;
  /** The photo the parts were read from; none means the drawn lantern witch. */
  photo?: Photo;
  /** What the reader's answer had that the pack does not know, dropped at the boundary. */
  dropped?: string[];
  /** Where the reading came from, for the screen to say. */
  source?: string;
}

export const minutesFor = (s: CostumeSettings) => s.daysLeft * s.hoursPerDay * 60;

export function solveAll(read: Reading, settings: CostumeSettings, skill: 1 | 2 | 3 | 4 | 5): Promise<Outcome<Tier, CostumeAttrs, Payload>> {
  const session = createSession(pack, settings);
  session.setDissection({ frame: read.frame, parts: read.parts }, { seeded: read.seeded });
  for (const id of read.confirmed) session.confirm(id);
  return session.plan({ budget: OPEN, minutes: minutesFor(settings), skill });
}

export type Solution =
  | { kind: "solving" }
  | { kind: "blocked"; reasons: string[] }
  | {
      kind: "ready";
      solved: CostumeSolved;
      picked: Picked<Tier, CostumeAttrs, Payload>;
      cheapest: number;
      dearest: number;
    };

export function useSolution(read: Reading, settings: CostumeSettings, skill: 1 | 2 | 3 | 4 | 5, budget: number): Solution {
  const [outcome, setOutcome] = useState<Outcome<Tier, CostumeAttrs, Payload> | null>(null);

  useEffect(() => {
    let live = true;
    setOutcome(null);
    solveAll(read, settings, skill).then((o) => live && setOutcome(o));
    return () => {
      live = false;
    };
  }, [read, settings, skill]);

  return useMemo((): Solution => {
    if (!outcome) return { kind: "solving" };
    if (outcome.kind === "needsConfirmation") return { kind: "blocked", reasons: [`check ${outcome.partIds.join(", ")} first`] };
    if (outcome.kind === "infeasible") return { kind: "blocked", reasons: outcome.result.reasons };
    // Only plans that fit the time can be picked, so the slider spans just their costs.
    const points = outcome.frontier.points.filter((p) => p.minutes <= minutesFor(settings));
    if (points.length === 0) return { kind: "blocked", reasons: [`no plan fits in ${minutesFor(settings)} min; give it more days or hours`] };
    const cheapest = points[0]!.cost;
    const dearest = points[points.length - 1]!.cost;
    const within = Math.min(Math.max(budget, cheapest), dearest);
    const picked = planForBudget(outcome, settings, { budget: within, minutes: minutesFor(settings), skill });
    return { kind: "ready", solved: outcome, picked, cheapest, dearest };
  }, [outcome, settings, skill, budget]);
}
