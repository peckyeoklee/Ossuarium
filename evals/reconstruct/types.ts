import type { Claim, Joint, Lost } from "../../core/types";
import type { Box, Drawing, PaperSettings, PartTool, Shape, ShapeHint, Tier, Vec3 } from "../../packs/papercraft";

export type View = "front" | "side";
export type Side = "left" | "right" | "top" | "bottom" | "front" | "back";
export type Counts = Partial<Record<PartTool, number>>;

/** `count` solids of category `part` touch a solid of category `to` and sit on its `side`, in model axes (x right, y up, z towards the viewer). */
export interface Attach {
  part: PartTool;
  to: PartTool;
  side: Side;
  count?: number;
}

/** What a modeller would build from the drawing. Categories left out of `drawn` and `solids` mean none. */
export interface Expect {
  view: View;
  /** Parts the child drew, per category, before any reading. */
  drawn: Counts;
  /** Solids a correct 3D reading has, per category. A side view mirrors its legs across the depth. */
  solids: Counts;
  attach: Attach[];
  /** Each list names categories in the order their solids run from left to right. */
  leftToRight: PartTool[][];
  /**
   * Mirror twins a modeller builds as one piece made twice. In a front view each pair is a left and a
   * right part, mirrored across the body's middle. In a side view it is a near and a far copy, mirrored
   * across the body's depth.
   */
  twins?: { category: PartTool; pairs: number }[];
  /** Categories whose solids sit in front of or behind the body's centre plane. */
  depth?: { part: PartTool; side: "front" | "back" }[];
  /** Categories the child drew as a plain rectangle or oval. */
  drawnAs?: Partial<Record<PartTool, "rect" | "oval">>;
  /** Pen strokes and the part whose front face carries them. */
  art?: { on: PartTool; strokes: number }[];
  note: string;
}

export interface Case {
  id: string;
  title: string;
  drawing: Drawing;
  expect: Expect;
}

export interface PartFact {
  id: string;
  category: PartTool;
  label: string;
  confidence: number;
  unsure: boolean;
  parent: string | null;
  side: string;
  hint: ShapeHint;
  box: Box;
  artStrokes: number;
}

export interface ChoiceFact {
  partId: string;
  category: PartTool;
  label: string;
  tier: Tier;
  option: string;
  shape: Shape | null;
  minutes: number;
  /** Why every other option lost: the plan's own explain lines and exclusion reasons. */
  why: string[];
}

export interface SolidFact {
  /** The part's id, with `#2`, `#3` added for further solids of the same part, such as a mirrored copy. */
  id: string;
  partId: string;
  category: PartTool;
  label: string;
  /** The chosen option's id, such as `box` or `flat`. */
  option: string;
  shape: Shape;
  min: Vec3;
  max: Vec3;
  centre: Vec3;
  artStrokes: number;
  /** Index into `faces` of the face the pen art is printed on, or null when there is none. */
  artFace: number | null;
  faces: Vec3[][];
}

export interface Contact {
  a: string;
  b: string;
  mm: number;
}

/** How far the walk got. `asks` means the Check screen still has a question and keeps the plan button off. */
export type Stage = "planned" | "asks" | "no-body" | "infeasible" | "over-lesson";

export interface RunFacts {
  settings: PaperSettings;
  lesson: number;
  stage: Stage;
  reasons: string[];
  /** The view the Check screen holds when the plan opens. */
  view: Claim<string>;
  verdict: { ok: boolean; headline: string; reasons: string[] } | null;
  parts: PartFact[];
  chosen: ChoiceFact[];
  /** The plan's child-to-parent joints, and the parts it left off. */
  joints: Joint[];
  lost: Lost[];
  solids: SolidFact[];
  /** Gaps between solids, by solid id. */
  contacts: Contact[];
}

/** The walk again with the view left as the adapter assumed it: what the Check screen asks, and how far the walk gets. */
export interface Asked {
  view: Claim<string>;
  questions: string[];
  stage: Stage;
}

export interface CaseFacts {
  id: string;
  title: string;
  view: View;
  asked: Asked;
  runs: RunFacts[];
}
