// The app's flow as a pure reducer: picture → check the parts → skill and budget → the manual.
// Nothing here waits or fetches; the screen runs the reading and dispatches the result.
import { CONFIRM_BELOW, type Skill } from "../../../core/index";
import type { Choices, Want } from "./manual";
import { removePart, type Reading } from "./reading";

export type Stage = "pick" | "reading" | "confirm" | "choose" | "manual";
export const STAGES: Stage[] = ["pick", "confirm", "choose", "manual"];
export const STAGE_NAME: Record<Exclude<Stage, "reading">, string> = { pick: "Picture", confirm: "Check the parts", choose: "Skill and budget", manual: "Manual" };

export interface State {
  stage: Stage;
  /** the sample id, "upload", or null. */
  picked: string | null;
  /** the costume's name, for the manual's cover. */
  title: string;
  reading: Reading | null;
  /** an upload preview while the reader works. */
  preview: string | null;
  /** a friendly message when an upload could not be read. */
  notice: string | null;
  /** the answer for each unsure part: true = keep it, false = leave it out. Unanswered parts stay out. */
  keep: Record<string, boolean>;
  skill: Skill;
  /** integer cents; null = no limit. */
  budget: number | null;
  want: Record<string, Want>;
}

export type Event =
  | { type: "sample"; id: string; title: string; reading: Reading }
  | { type: "upload"; preview: string }
  | { type: "uploadRead"; reading: Reading }
  | { type: "uploadFailed"; notice: string }
  | { type: "keep"; partId: string; keep: boolean }
  | { type: "remove"; partId: string }
  | { type: "skill"; skill: Skill }
  | { type: "budget"; cents: number | null }
  | { type: "want"; partId: string; want: Want | null }
  | { type: "go"; stage: Stage }
  | { type: "restart" };

export function initial(): State {
  return { stage: "pick", picked: null, title: "", reading: null, preview: null, notice: null, keep: {}, skill: 2, budget: null, want: {} };
}

/** Parts the reader was unsure of (confidence strictly below 0.6). Exactly 0.6 passes. */
export const unsure = (r: Reading | null) => (r ? r.parts.filter((p) => p.confidence < CONFIRM_BELOW && p.category !== "brim") : []);

const fresh = (s: State, reading: Reading, picked: string, title: string): State => ({
  ...initial(),
  skill: s.skill,
  budget: s.budget,
  stage: "confirm",
  picked,
  title,
  reading,
});

export function reduce(s: State, e: Event): State {
  switch (e.type) {
    case "sample":
      return fresh(s, e.reading, e.id, e.title);
    case "upload":
      return { ...s, stage: "reading", picked: "upload", preview: e.preview, notice: null };
    case "uploadRead":
      return s.stage === "reading" ? fresh(s, e.reading, "upload", "Your costume") : s;
    case "uploadFailed":
      return s.stage === "reading" ? { ...s, stage: "pick", picked: null, preview: null, notice: e.notice } : s;
    case "keep":
      return { ...s, keep: { ...s.keep, [e.partId]: e.keep } };
    case "remove": {
      if (!s.reading) return s;
      const { [e.partId]: _k, ...keep } = s.keep;
      const { [e.partId]: _w, ...want } = s.want;
      return { ...s, reading: removePart(s.reading, e.partId), keep, want };
    }
    case "skill":
      return { ...s, skill: e.skill };
    case "budget":
      return { ...s, budget: e.cents };
    case "want": {
      const { [e.partId]: _old, ...want } = s.want;
      return { ...s, want: e.want ? { ...want, [e.partId]: e.want } : want };
    }
    case "go":
      if (e.stage !== "pick" && !s.reading) return s;
      return { ...s, stage: e.stage, notice: e.stage === "pick" ? null : s.notice };
    case "restart":
      return { ...initial(), skill: s.skill, budget: s.budget };
  }
}

/** The engine's choices for the current state. */
export function choicesOf(s: State): Choices {
  return {
    skill: s.skill,
    ...(s.budget !== null ? { budget: s.budget } : {}),
    confirmed: Object.entries(s.keep).flatMap(([id, k]) => (k ? [id] : [])),
    want: s.want,
  };
}
