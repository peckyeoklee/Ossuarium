import { useEffect, useMemo, useState } from "react";
import { createSession, type Outcome } from "../../../core/engine";
import pack, { type PaperAttrs, type PaperSettings, type Payload, type Tier } from "../../../packs/papercraft";
import { planAt, type Picked, type Solved } from "../../hero/frontier";
import type { Parts, Setup } from "./flow";

type PaperOutcome = Outcome<Tier, PaperAttrs, Payload>;
type PaperPicked = Picked<Tier, PaperAttrs, Payload>;
type PaperSolved = Solved<Tier, PaperAttrs, Payload>;

export const OPEN = Number.MAX_SAFE_INTEGER;

export function solve(parts: Parts, settings: PaperSettings, seeded: boolean): Promise<PaperOutcome> {
  const session = createSession(pack, settings);
  session.setParts(parts, { seeded });
  return session.plan({ budget: OPEN, minutes: OPEN, skill: settings.ageBand });
}

export function pickLesson(outcome: PaperSolved, settings: PaperSettings, lesson: number) {
  return planAt(pack, outcome, settings, { budget: OPEN, minutes: lesson, skill: settings.ageBand });
}

export type Solution =
  | { kind: "solving" }
  | { kind: "blocked"; reasons: string[] }
  | { kind: "ready"; outcome: PaperSolved; settings: PaperSettings; picked: PaperPicked };

interface Result {
  settings: PaperSettings;
  outcome: PaperOutcome;
}

export function useSolution(parts: Parts, setup: Setup, seeded: boolean): Solution {
  const [solved, setSolved] = useState<Result | null>(null);
  const { settings, lesson } = setup;

  useEffect(() => {
    let live = true;
    solve(parts, settings, seeded).then((outcome) => live && setSolved({ settings, outcome }));
    return () => {
      live = false;
    };
  }, [parts, settings, seeded]);

  const picked = useMemo(
    () => (solved?.outcome.kind === "planned" ? pickLesson(solved.outcome, solved.settings, lesson) : null),
    [solved, lesson],
  );

  if (!solved) return { kind: "solving" };
  const { outcome } = solved;
  if (outcome.kind === "needsConfirmation") return { kind: "blocked", reasons: [`check ${outcome.partIds.join(", ")} first`] };
  if (outcome.kind === "infeasible") return { kind: "blocked", reasons: outcome.result.reasons };
  return { kind: "ready", outcome, settings: solved.settings, picked: picked! };
}
