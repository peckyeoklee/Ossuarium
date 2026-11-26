import type { Dissection, Frame, Part } from "../../../core/types";
import { isUnsure, stated, toParts } from "../../../core/vision";
import pack, { drawings, type Drawing, type PaperAttrs, type PaperSettings, type PartTool, type ShapeHint, type Stroke, type View } from "../../../packs/papercraft";

export type Step = "draw" | "check" | "plan" | "print";
export type Parts = Part<PaperAttrs>[];

export interface Sketch {
  drawing: Drawing;
  sample: string | null;
}

export interface Reading {
  frame: Frame;
  parts: Parts;
}

export interface Dissected extends Sketch, Reading {}

export type Flow =
  | (Sketch & { step: "draw" })
  | (Dissected & { step: "check" })
  | (Dissected & { step: "plan" })
  | (Dissected & { step: "print" });

export interface Setup {
  settings: PaperSettings;
  lesson: number;
}

export interface State {
  flow: Flow;
  setup: Setup;
}

export interface Fix {
  category?: PartTool;
  hint?: ShapeHint;
}

export type Action =
  | { type: "stroke"; stroke: Stroke }
  | { type: "undo" }
  | { type: "clear" }
  | { type: "sample"; id: string }
  | { type: "read"; dissection: Dissection<PaperAttrs> }
  | { type: "fix"; id: string; fix: Fix }
  | { type: "view"; view: View }
  | { type: "go"; step: Step }
  | { type: "settings"; patch: Partial<PaperSettings> }
  | { type: "lesson"; minutes: number };

export const LESSON = { min: 10, max: 90 };
const BLANK: Drawing = { width: 600, height: 800, strokes: [] };
const OWN_SETUP: Setup = { settings: { ageBand: 2, heightCm: 10, sheetLimit: 4 }, lesson: 40 };

export const hasBody = (parts: Parts) => parts.some((p) => p.category === "body");
export const unsure = (parts: Parts) => parts.filter((p) => p.needsConfirmation);
export const viewUnsure = (frame: Frame) => isUnsure(frame.view);
export const ready = ({ frame, parts }: Reading) => hasBody(parts) && unsure(parts).length === 0 && !viewUnsure(frame);

const clampLesson = (n: number) => Math.min(LESSON.max, Math.max(LESSON.min, Math.round(n)));

function labelFor(part: Part<PaperAttrs>, category: PartTool): string {
  const name = pack.taxonomy.find((c) => c.id === category)!.label;
  const number = /\s(\d+)$/.exec(part.label)?.[1];
  return number ? `${name} ${number}` : name;
}

function fixPart(part: Part<PaperAttrs>, fix: Fix): Part<PaperAttrs> {
  const category = fix.category ?? (part.category as PartTool);
  return {
    ...part,
    category,
    label: category === part.category ? part.label : labelFor(part, category),
    attrs: { ...part.attrs, hint: fix.hint ?? part.attrs.hint },
    needsConfirmation: false,
  };
}

function sampleState(id: string, step: Step, lesson?: number): State | null {
  const seeded = drawings.find((d) => d.id === id);
  const fixture = pack.fixtures.find((f) => f.id === id);
  if (!seeded || !fixture) return null;
  const canvas = { drawing: seeded.drawing, sample: id };
  const flow: Flow = step === "draw" ? { ...canvas, step } : { ...canvas, step, frame: fixture.frame, parts: toParts(fixture.parts) };
  return { flow, setup: { settings: seeded.settings, lesson: clampLesson(lesson ?? seeded.minutes) } };
}

const drawn = (state: State, strokes: Stroke[]): State => ({
  ...state,
  flow: { step: "draw", drawing: { ...state.flow.drawing, strokes }, sample: null },
});

function go(state: State, step: Step): State {
  const { flow } = state;
  if (step === "draw") return { ...state, flow: { step, drawing: flow.drawing, sample: flow.sample } };
  if (flow.step === "draw") return state;
  if (step !== "check" && !ready(flow)) return state;
  return { ...state, flow: { ...flow, step } };
}

export function reduce(state: State, action: Action): State {
  const { flow, setup } = state;
  switch (action.type) {
    case "stroke":
      return drawn(state, [...flow.drawing.strokes, action.stroke]);
    case "undo":
      return drawn(state, flow.drawing.strokes.slice(0, -1));
    case "clear":
      return drawn(state, []);
    case "sample":
      return sampleState(action.id, "draw") ?? state;
    case "read": {
      const { frame, parts } = action.dissection;
      return { ...state, flow: { step: "check", drawing: flow.drawing, sample: flow.sample, frame, parts: toParts(parts) } };
    }
    case "fix":
      if (flow.step === "draw") return state;
      return { ...state, flow: { ...flow, parts: flow.parts.map((p) => (p.id === action.id ? fixPart(p, action.fix) : p)) } };
    case "view":
      if (flow.step === "draw") return state;
      return { ...state, flow: { ...flow, frame: { view: stated(action.view) } } };
    case "go":
      return go(state, action.step);
    case "settings":
      return { ...state, setup: { ...setup, settings: { ...setup.settings, ...action.patch } } };
    case "lesson":
      return { ...state, setup: { ...setup, lesson: clampLesson(action.minutes) } };
  }
}

const STEPS: readonly Step[] = ["draw", "check", "plan", "print"];

export function fromHash(hash: string): State {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const step = STEPS.find((s) => s === path) ?? "draw";
  const lesson = Number(params.get("lesson"));
  const sample = params.get("sample");
  const state = sample ? sampleState(sample, step, Number.isFinite(lesson) && lesson > 0 ? lesson : undefined) : null;
  return state ?? { flow: { step: "draw", drawing: BLANK, sample: null }, setup: OWN_SETUP };
}

export const toHash = ({ flow }: State) => `#/${flow.step}${flow.sample ? `?sample=${flow.sample}` : ""}`;
