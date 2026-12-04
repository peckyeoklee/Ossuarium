// The pack's own reading of a drawing: richer than a core Part. Each placement fact is a claim with a
// confidence, so the Check screen can ask about the ones it is unsure of. Core sees only `toCoreParts`.
import type { Part } from "../../core/types";
import type { PaperAttrs, ShapeHint } from "./types";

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

/** The engine's view of a reading: one confidence, the parent, the number of copies, and the hint. */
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
      hint: p.attrs.hint,
    };
  });
}
