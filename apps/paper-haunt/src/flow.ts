import type { Skill } from "../../../core/types";
import { drawings, isUnsure, kinds, readDrawing, stated, toParts, type Dissection, type Drawing, type Frame, type PaperPart, type PartTool, type ShapeHint, type Stroke, type View } from "../../../packs/papercraft";

export type Step = "draw" | "check" | "make";
export type Parts = PaperPart[];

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
  | (Dissected & { step: "make" });

/** The engine's settings, as the app keeps them: the age band (skill) and the decoration's height. */
export interface Setup {
  skill: Skill;
  heightMm: number;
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
  | { type: "pick"; id: string }
  | { type: "read"; dissection: Dissection }
  | { type: "fix"; id: string; fix: Fix }
  | { type: "leaveOff"; id: string }
  | { type: "view"; view: View }
  | { type: "go"; step: Step }
  | { type: "setup"; patch: Partial<Setup> }
  | { type: "load"; hash: string };

const BLANK: Drawing = { width: 600, height: 800, strokes: [] };
const OWN_SETUP: Setup = { skill: 3, heightMm: 100 };

export const hasBody = (parts: Parts) => parts.some((p) => p.category === "body");
export const unsure = (parts: Parts) => parts.filter((p) => p.needsConfirmation);
export const viewUnsure = (frame: Frame) => isUnsure(frame.view);
export const ready = ({ frame, parts }: Reading) => hasBody(parts) && unsure(parts).length === 0 && !viewUnsure(frame);

function labelFor(part: PaperPart, category: PartTool): string {
  const name = kinds[category].label;
  const number = /\s(\d+)$/.exec(part.label)?.[1];
  return number ? `${name} ${number}` : name;
}

function fixPart(part: PaperPart, fix: Fix): PaperPart {
  const category = fix.category ?? (part.category as PartTool);
  return {
    ...part,
    category,
    label: category === part.category ? part.label : labelFor(part, category),
    attrs: { ...part.attrs, hint: fix.hint ?? part.attrs.hint },
    needsConfirmation: false,
  };
}

/** Leaves a part off the monster: its children glue to its parent instead. The body cannot be left off. */
export function leaveOff(parts: Parts, id: string): Parts {
  const gone = parts.find((p) => p.id === id);
  if (!gone || gone.category === "body") return parts;
  const up = gone.place.parent;
  return parts.filter((p) => p.id !== id).map((p) => (p.place.parent.value === id ? { ...p, place: { ...p.place, parent: up } } : p));
}

function sampleState(id: string, step: Step): State | null {
  const seeded = drawings.find((d) => d.id === id);
  if (!seeded) return null;
  const canvas = { drawing: seeded.drawing, sample: id };
  const read = readDrawing(seeded.drawing);
  const flow: Flow = step === "draw" ? { ...canvas, step } : { ...canvas, step, frame: read.frame, parts: toParts(read.parts) };
  return { flow, setup: { skill: seeded.skill, heightMm: seeded.heightMm } };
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
    case "pick":
      return sampleState(action.id, "check") ?? state;
    case "read": {
      const { frame, parts } = action.dissection;
      return { ...state, flow: { step: "check", drawing: flow.drawing, sample: flow.sample, frame, parts: toParts(parts) } };
    }
    case "fix":
      if (flow.step === "draw") return state;
      return { ...state, flow: { ...flow, parts: flow.parts.map((p) => (p.id === action.id ? fixPart(p, action.fix) : p)) } };
    case "leaveOff":
      if (flow.step === "draw") return state;
      return { ...state, flow: { ...flow, parts: leaveOff(flow.parts, action.id) } };
    case "view":
      if (flow.step === "draw") return state;
      return { ...state, flow: { ...flow, frame: { view: stated(action.view) } } };
    case "go":
      return go(state, action.step);
    case "setup":
      return { ...state, setup: { ...setup, ...action.patch } };
    case "load":
      return fromHash(action.hash);
  }
}

const STEPS: readonly Step[] = ["draw", "check", "make"];

export function fromHash(hash: string): State {
  const [path = "", query = ""] = hash.replace(/^#\/?/, "").split("?");
  const params = new URLSearchParams(query);
  const step = STEPS.find((s) => s === path) ?? "draw";
  const sample = params.get("sample");
  const state = sample ? sampleState(sample, step) : null;
  return state ?? { flow: { step: "draw", drawing: BLANK, sample: null }, setup: OWN_SETUP };
}

export const toHash = ({ flow }: State) => `#/${flow.step}${flow.sample ? `?sample=${flow.sample}` : ""}`;
