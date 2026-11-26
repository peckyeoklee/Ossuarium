import type { Category } from "../../core/pack";
import type { PartTool, Shape, Side, Tier, View } from "./types";

export const views: readonly View[] = ["front", "side"];
export const sides: readonly Side[] = ["front", "back", "top", "bottom", "left", "right"];

export const tiers: Record<Tier, { label: string }> = {
  fold: { label: "Fold" },
  flat: { label: "Flat cut-out" },
  skip: { label: "Leave off" },
};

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
  horn: {
    label: "Horn",
    hints: ["strokes drawn with the horn crayon", "pointy horns fold best as pyramids"],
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

const tiersOf = (k: PartKind): Tier[] => [...(k.fold ? (["fold"] as const) : []), "flat", ...(k.skippable ? (["skip"] as const) : [])];

export const taxonomy: Category<Tier>[] = PART_TOOLS.map((id) => ({
  id,
  label: kinds[id].label,
  tiers: tiersOf(kinds[id]),
  hints: kinds[id].hints,
  defaults: { ...(kinds[id].side && { side: kinds[id].side }), ...(kinds[id].layer !== undefined && { layer: kinds[id].layer }) },
}));
