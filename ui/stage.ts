// Stage geometry: pure functions, no React and no DOM. Spec: .kiro/specs/ui-design/design.md "Stage geometry".
import type { Solid } from "../core/types";
import { isoScene } from "./iso";

/** The stage is a fixed 1000 x 640 box; the model is drawn in the central area. */
export const STAGE = { w: 1000, h: 640 } as const;
export const MODEL_AREA = { x: 300, y: 20, w: 400, h: 600 } as const;
export const CALLOUT = { w: 270, leftX: 20, rightX: 710, gap: 150, minY: 20, maxY: 580, maxPerSide: 4, maxItems: 8, attachY: 24 } as const;

export type Side = "L" | "R";
export interface LayoutInput {
  id: string;
  anchor: [number, number];
}
export interface LayoutBox {
  id: string;
  side: Side;
  y: number;
}

const byId = (a: LayoutInput, b: LayoutInput) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * Put each callout on the side of the model its anchor is on (left of x 500 is left; anchors exactly on 500 go to the
 * side with fewer boxes, left on a tie, in id order), at most 4 per side (overflow moves to the other side), sorted by
 * anchor y, ideal y = anchor.y - 24, pushed down to keep 150px gaps. Every y stays in 20..580 (the box top; a box is 140 tall).
 * Returns null when it does not fit (more than 8 items), so the caller shows the list. Output is sorted by id: the
 * result does not depend on input order.
 */
export function layoutCallouts(items: readonly LayoutInput[]): LayoutBox[] | null {
  if (items.length > CALLOUT.maxItems) return null;
  const sorted = [...items].sort(byId);
  const side: Record<Side, LayoutInput[]> = { L: [], R: [] };
  const middle: LayoutInput[] = [];
  for (const it of sorted) {
    if (it.anchor[0] < 500) side.L.push(it);
    else if (it.anchor[0] > 500) side.R.push(it);
    else middle.push(it);
  }
  for (const it of middle) (side.L.length <= side.R.length ? side.L : side.R).push(it);
  // overflow: the boxes whose anchor is nearest the centre line move across
  for (const [from, to] of [["L", "R"], ["R", "L"]] as const) {
    while (side[from].length > CALLOUT.maxPerSide && side[to].length < CALLOUT.maxPerSide) {
      const pick = [...side[from]].sort((a, b) => Math.abs(a.anchor[0] - 500) - Math.abs(b.anchor[0] - 500) || byId(a, b))[0]!;
      side[from] = side[from].filter((x) => x !== pick);
      side[to].push(pick);
    }
    if (side[from].length > CALLOUT.maxPerSide) return null;
  }
  const out: LayoutBox[] = [];
  for (const s of ["L", "R"] as const) {
    const col = [...side[s]].sort((a, b) => a.anchor[1] - b.anchor[1] || byId(a, b));
    const ys = col.map((it) => Math.max(CALLOUT.minY, it.anchor[1] - CALLOUT.attachY));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i]!, ys[i - 1]! + CALLOUT.gap);
    for (let i = ys.length - 1; i >= 0; i--) {
      const limit = i === ys.length - 1 ? CALLOUT.maxY : ys[i + 1]! - CALLOUT.gap;
      ys[i] = Math.min(ys[i]!, limit);
    }
    if (ys.length > 0 && ys[0]! < CALLOUT.minY) return null;
    col.forEach((it, i) => out.push({ id: it.id, side: s, y: ys[i]! }));
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * The anchor of each part: the centre of its drawn faces (average of every face point of every box of that part),
 * mapped from the scene's viewBox into the model area with a "meet" fit (uniform scale, centred), the same fit the
 * browser applies to the IsoDiagram svg inside that area.
 */
export function modelAnchors(solids: readonly Solid[], opts: { yaw?: number } = {}): Record<string, [number, number]> {
  if (solids.length === 0) return {};
  const scene = isoScene(solids, { yaw: opts.yaw ?? 0 });
  const vb = scene.viewBox;
  if (!(vb.w > 0) || !(vb.h > 0)) return {};
  const k = Math.min(MODEL_AREA.w / vb.w, MODEL_AREA.h / vb.h);
  const ox = MODEL_AREA.x + (MODEL_AREA.w - vb.w * k) / 2;
  const oy = MODEL_AREA.y + (MODEL_AREA.h - vb.h * k) / 2;
  const sums = new Map<string, { x: number; y: number; n: number }>();
  for (const box of scene.boxes) {
    const s = sums.get(box.partId) ?? { x: 0, y: 0, n: 0 };
    for (const face of box.faces) {
      for (const [px, py] of face.points) {
        s.x += px;
        s.y += py;
        s.n += 1;
      }
    }
    sums.set(box.partId, s);
  }
  const out: Record<string, [number, number]> = {};
  for (const [id, s] of sums) {
    if (s.n === 0) continue;
    const x = ox + (s.x / s.n - vb.x) * k;
    const y = oy + (s.y / s.n - vb.y) * k;
    out[id] = [Math.min(MODEL_AREA.x + MODEL_AREA.w, Math.max(MODEL_AREA.x, x)), Math.min(MODEL_AREA.y + MODEL_AREA.h, Math.max(MODEL_AREA.y, y))];
  }
  return out;
}
