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
  /** Side views: categories whose solids come in near/far pairs across the depth. */
  acrossDepth?: { category: PartTool; pairs: number }[];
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
  partId: string;
  category: PartTool;
  label: string;
  shape: Shape;
  min: Vec3;
  max: Vec3;
  centre: Vec3;
  artStrokes: number;
  faces: Vec3[][];
}

export interface Contact {
  a: string;
  b: string;
  mm: number;
}

export type Stage = "planned" | "no-body" | "infeasible" | "over-lesson";

export interface RunFacts {
  settings: PaperSettings;
  lesson: number;
  stage: Stage;
  reasons: string[];
  verdict: { ok: boolean; headline: string; reasons: string[] } | null;
  parts: PartFact[];
  chosen: ChoiceFact[];
  solids: SolidFact[];
  contacts: Contact[];
}

export interface CaseFacts {
  id: string;
  title: string;
  view: View;
  runs: RunFacts[];
}
