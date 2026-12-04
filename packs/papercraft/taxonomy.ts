import type { Primitive, Skill } from "../../core/types";
import type { PartTool, Shape, ShapeHint, Side, View } from "./types";

export const views: readonly View[] = ["front", "side"];
export const sides: readonly Side[] = ["front", "back", "top", "bottom", "left", "right"];

export interface PartKind {
  label: string;
  hints: string[];
  fold: { shapes: Shape[]; depth: (w: number, h: number) => number } | null;
  skippable: boolean;
  side?: Side;
  /** Crayons this part usually glues to, nearest first; none means the root. */
  sitsOn: PartTool[];
  /** Drawn once on the near side in a side view, so it stands for a near and a far copy. */
  paired: boolean;
  layer?: number;
}

const bodyDepth = (w: number) => 0.6 * w;
const limbDepth = (w: number, h: number) => Math.min(w, h);
const squareBase = (w: number) => w;

export const kinds: Record<PartTool, PartKind> = {
  body: {
    label: "Body",
    hints: ["strokes drawn with the body crayon", "its height sets the monster's height"],
    fold: { shapes: ["box", "hexprism"], depth: bodyDepth },
    skippable: false,
    sitsOn: [],
    paired: false,
  },
  head: {
    label: "Head",
    hints: ["strokes drawn with the head crayon"],
    fold: { shapes: ["box", "hexprism"], depth: bodyDepth },
    skippable: true,
    side: "top",
    sitsOn: ["body"],
    paired: false,
  },
  stem: {
    label: "Stem",
    hints: ["strokes drawn with the stem crayon", "a pumpkin stem folds as a small box"],
    fold: { shapes: ["box", "hexprism"], depth: limbDepth },
    skippable: true,
    side: "top",
    sitsOn: ["body", "head"],
    paired: false,
  },
  horn: {
    label: "Horn",
    hints: ["strokes drawn with the horn crayon", "pointy horns fold best as pyramids"],
    fold: { shapes: ["pyramid", "triprism"], depth: squareBase },
    skippable: true,
    side: "top",
    sitsOn: ["head", "body"],
    paired: true,
  },
  ear: {
    label: "Ear",
    hints: ["strokes drawn with the ear crayon", "pointy ears fold best as pyramids"],
    fold: { shapes: ["pyramid", "triprism"], depth: squareBase },
    skippable: true,
    side: "top",
    sitsOn: ["head", "body"],
    paired: true,
  },
  eye: {
    label: "Eye",
    hints: ["strokes drawn with the eye crayon", "eyes are always flat cut-outs"],
    fold: null,
    skippable: true,
    side: "front",
    sitsOn: ["head", "body"],
    paired: false,
  },
  mouth: {
    label: "Mouth",
    hints: ["strokes drawn with the mouth crayon", "mouths are always flat cut-outs"],
    fold: null,
    skippable: true,
    side: "front",
    sitsOn: ["head", "body"],
    paired: false,
  },
  arm: {
    label: "Arm",
    hints: ["strokes drawn with the arm crayon"],
    fold: { shapes: ["box", "hexprism"], depth: limbDepth },
    skippable: true,
    sitsOn: ["body"],
    paired: true,
  },
  leg: {
    label: "Leg",
    hints: ["strokes drawn with the leg crayon"],
    fold: { shapes: ["box", "hexprism"], depth: limbDepth },
    skippable: true,
    side: "bottom",
    sitsOn: ["body"],
    paired: true,
  },
  wing: {
    label: "Wing",
    hints: ["strokes drawn with the wing crayon", "thin wings are best as flat cut-outs"],
    fold: { shapes: ["triprism"], depth: limbDepth },
    skippable: true,
    side: "back",
    sitsOn: ["body"],
    paired: true,
    layer: -1,
  },
  tail: {
    label: "Tail",
    hints: ["strokes drawn with the tail crayon"],
    fold: { shapes: ["box", "hexprism"], depth: limbDepth },
    skippable: true,
    side: "back",
    sitsOn: ["body"],
    paired: false,
    layer: -1,
  },
};

export const PART_TOOLS = Object.keys(kinds) as PartTool[];

export type FoldShape = Exclude<Shape, "cutout">;
export const FOLD_SKILL: Record<FoldShape, Skill> = { box: 1, pyramid: 2, triprism: 2, hexprism: 3 };
export const SHAPE_NAME: Record<FoldShape, string> = { box: "box", pyramid: "pyramid", triprism: "triangle prism", hexprism: "hexagon prism" };
const HINT_SHAPE: Record<ShapeHint, Shape> = { blocky: "box", round: "hexprism", pointy: "pyramid", thin: "cutout" };

/**
 * The paper build that matches what was drawn: the hint's fold if the part's kind folds that way, else the kind's
 * first fold; thin parts and parts that never fold (eyes) are flat cut-outs.
 */
export function faithfulShape(category: string, hint: ShapeHint): Shape {
  const fold = kinds[category as PartTool]?.fold;
  if (!fold || hint === "thin") return "cutout";
  const want = HINT_SHAPE[hint];
  return fold.shapes.includes(want) ? want : fold.shapes[0]!;
}

/** The paper net that folds each engine primitive (core/shapes.ts): round solids fold as hexagon prisms, points as pyramids. */
export const NET_FOR: Record<Primitive, Shape> = {
  box: "box",
  cylinder: "hexprism",
  sphere: "hexprism",
  cone: "pyramid",
  pyramid: "pyramid",
  wedge: "triprism",
  cutout: "cutout",
};

/** The paper build for a part with no drawn hint (typed in by hand): its engine primitive's net if the part's kind
 *  folds that way, else the kind's first fold; a cutout, or a kind that never folds, is a flat cut-out. */
export function netForPrimitive(category: string, primitive: Primitive | undefined): Shape {
  const fold = kinds[category as PartTool]?.fold;
  const want = NET_FOR[primitive ?? "box"];
  if (!fold || want === "cutout") return "cutout";
  return fold.shapes.includes(want) ? want : fold.shapes[0]!;
}

export const skillFor = (shape: Shape): Skill => (shape === "cutout" ? 1 : FOLD_SKILL[shape]);
