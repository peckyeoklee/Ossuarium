// The pack's own reading of a drawing: richer than a core Part. Each placement fact is a claim with a
// confidence, so the Check screen can ask about the ones it is unsure of. Core sees only `toCoreParts`.
import type { Anchor, Part, Primitive, Shape } from "../../core/types";
import { faithfulShape } from "./taxonomy";
import type { PaperAttrs, ShapeHint, Vec2 } from "./types";

export type Told = "seen" | "stated" | "assumed";

export interface Claim<V> {
  value: V;
  told: Told;
  confidence: number;
}

/** Where the part was drawn, as fractions of the page, and its turn in radians. */
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
  turn: number;
}

export interface Copies {
  n: number;
  mirror: boolean;
}

export interface Placement {
  region: Region;
  parent: Claim<string | null>;
  side: Claim<string>;
  layer: number;
  copies: Claim<Copies>;
  twin: string | null;
}

export interface Frame {
  view: Claim<string>;
}

export interface PaperPart {
  id: string;
  category: string;
  label: string;
  confidence: number;
  attrs: PaperAttrs;
  place: Placement;
  needsConfirmation: boolean;
}

export type DissectedPart = Omit<PaperPart, "needsConfirmation">;

export interface Dissection {
  frame: Frame;
  parts: DissectedPart[];
}

export const CONFIRM_BELOW = 0.6;
export const ASSUMED_CONFIDENCE = CONFIRM_BELOW;

export const seen = <V>(value: V, confidence: number): Claim<V> => ({ value, told: "seen", confidence });
export const assumed = <V>(value: V, confidence = ASSUMED_CONFIDENCE): Claim<V> => ({ value, told: "assumed", confidence });
export const stated = <V>(value: V): Claim<V> => ({ value, told: "stated", confidence: 1 });

export const WHOLE: Region = { x: 0, y: 0, w: 1, h: 1, turn: 0 };

const claimsOf = (p: DissectedPart): Claim<unknown>[] => [p.place.parent, p.place.side, p.place.copies];
export const isUnsure = (claim: Claim<unknown>) => claim.confidence < CONFIRM_BELOW;

/** The lowest of the shape reading and the placement claims: one number for core's confirm step. */
export const overallConfidence = (p: DissectedPart): number => Math.min(p.confidence, ...claimsOf(p).map((c) => c.confidence));

export function toParts(dissected: readonly DissectedPart[]): PaperPart[] {
  return dissected.map((p) => ({ ...p, needsConfirmation: overallConfidence(p) < CONFIRM_BELOW }));
}

/**
 * A core part that also carries the drawn shape hint. Core's Part has no slot for pack attributes; core copies
 * parts with object spread, so the extra field reaches options(). A part without it (added by hand) is read as blocky.
 */
export type HintedPart = Part & { hint?: ShapeHint };

export const hintOf = (part: Part): ShapeHint => (part as HintedPart).hint ?? "blocky";

const ANCHORS: readonly string[] = ["top", "bottom", "left", "right", "front", "back"];
const MAX_OUTLINE = 36;
const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** The primitive the engine draws a part as: what its paper build folds into, read the way it was drawn. */
function primitiveOf(category: string, hint: ShapeHint): Primitive {
  if (faithfulShape(category, hint) === "cutout") return "cutout";
  // horns and ears fold as square pyramids, so the diagram draws them as pyramids too
  if (category === "horn" || category === "ear") return "pyramid";
  if (hint === "pointy") return "cone";
  if (hint === "round") return category === "body" || category === "head" ? "sphere" : "cylinder";
  return "box";
}

/** An outline in 0..1 of its own box (u right, v down), at most MAX_OUTLINE points. */
function unitOutline(points: readonly Vec2[], box: { x: number; y: number; w: number; h: number }): [number, number][] {
  const step = Math.max(1, Math.ceil(points.length / MAX_OUTLINE));
  const kept = points.filter((_, i) => i % step === 0);
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return kept.map((q) => [round3(clamp((q.x - box.x) / (box.w || 1))), round3(clamp((q.y - box.y) / (box.h || 1)))]);
}

const OPPOSITE: Record<string, string> = { left: "right", right: "left" };
/** Two drawn twins, one on each side of their parent. */
const isMirrorPair = (a: DissectedPart, b: DissectedPart | undefined) => b !== undefined && OPPOSITE[a.place.side.value] === b.place.side.value;

/**
 * The part's shape for the engine's model, read from the drawing: drawn sizes (canvas px; the model scales the
 * whole tree to the asked height), the primitive it folds into, the face of its parent it was drawn on and where
 * on that face. A drawn left and right pair (two wings) shares the first one's shape, mirrored onto both sides.
 */
export function coreShapeOf(p: DissectedPart, all: readonly DissectedPart[]): Shape {
  const twin = p.place.twin === null ? undefined : all.find((q) => q.id === p.place.twin);
  const pair = isMirrorPair(p, twin);
  const own = pair && twin && twin.id < p.id ? twin : p;
  const { box, hull, hint } = own.attrs;
  const kind = primitiveOf(own.category, hint);
  const w = Math.max(box.w, 1);
  const h = Math.max(box.h, 1);
  const d = kind === "cutout" ? Math.max(2, 0.04 * Math.max(w, h)) : kind === "sphere" ? 0.85 * Math.min(w, h) : own.category === "body" || own.category === "head" ? 0.6 * w : Math.min(w, h);
  const side = own.place.side.value;
  const anchor = (ANCHORS.includes(side) ? side : "top") as Anchor;
  const parent = p.place.parent.value === null ? undefined : all.find((q) => q.id === p.place.parent.value);
  const shape: Shape = { w: round3(w), h: round3(h), d: round3(d), kind };
  if (kind === "cutout") shape.outline = unitOutline(own.attrs.outline ?? hull, box);
  if (parent) {
    shape.anchor = anchor;
    const pb = parent.attrs.box;
    const dx = round3((box.x + box.w / 2 - (pb.x + pb.w / 2)) / (pb.w / 2 || 1));
    const dy = round3(-(box.y + box.h / 2 - (pb.y + pb.h / 2)) / (pb.h / 2 || 1));
    shape.at = anchor === "front" || anchor === "back" ? [dx, dy] : anchor === "top" || anchor === "bottom" ? [dx, 0] : [0, dy];
    if (pair) shape.mirror = true;
  }
  return shape;
}

/** The engine's view of a reading: one confidence, the parent, the number of copies, the drawn shape and the hint. */
export function toCoreParts(parts: readonly DissectedPart[]): HintedPart[] {
  return parts.map((p) => {
    const confidence = Math.round(overallConfidence(p) * 100) / 100;
    return {
      id: p.id,
      category: p.category,
      label: p.label,
      confidence,
      parent: p.place.parent.value,
      copies: p.place.copies.value.n,
      needsConfirm: confidence < CONFIRM_BELOW,
      shape: coreShapeOf(p, parts),
      hint: p.attrs.hint,
    };
  });
}
