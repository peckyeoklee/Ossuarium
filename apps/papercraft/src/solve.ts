import { useEffect, useMemo, useState } from "react";
import { createSession, planAt, type Outcome, type Picked, type Solved } from "../../../core/engine";
import pack, { type PaperAttrs, type PaperSettings, type Payload, type Tier } from "../../../packs/papercraft";
import type { Reading, Setup } from "./flow";

type PaperOutcome = Outcome<Tier, PaperAttrs, Payload>;
type PaperPicked = Picked<Tier, PaperAttrs, Payload>;
type PaperSolved = Solved<Tier, PaperAttrs, Payload>;

export const OPEN = Number.MAX_SAFE_INTEGER;

export function solve(read: Reading, settings: PaperSettings, seeded: boolean): Promise<PaperOutcome> {
  const session = createSession(pack, settings);
  session.setDissection(read, { seeded });
  for (const p of read.parts) if (!p.needsConfirmation) session.confirm(p.id);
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

export function useSolution({ frame, parts }: Reading, setup: Setup, seeded: boolean): Solution {
  const [solved, setSolved] = useState<Result | null>(null);
  const { settings, lesson } = setup;

  useEffect(() => {
    let live = true;
    solve({ frame, parts }, settings, seeded).then((outcome) => live && setSolved({ settings, outcome }));
    return () => {
      live = false;
    };
  }, [frame, parts, settings, seeded]);

  const picked = useMemo(
    () => (solved?.outcome.kind === "planned" ? pickLesson(solved.outcome, solved.settings, lesson) : null),
    [solved, lesson],
  );

  if (!solved) return { kind: "solving" };
  const { outcome } = solved;
  if (outcome.kind === "needsConfirmation") {
    const view = outcome.view ? ["say which way your monster faces first"] : [];
    const parts = outcome.partIds.length > 0 ? [`check ${outcome.partIds.join(", ")} first`] : [];
    return { kind: "blocked", reasons: [...view, ...parts] };
  }
  if (outcome.kind === "infeasible") return { kind: "blocked", reasons: outcome.result.reasons };
  return { kind: "ready", outcome, settings: solved.settings, picked: picked! };
}
