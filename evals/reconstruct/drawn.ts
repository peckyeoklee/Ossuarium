import type { Drawing, PartTool, Stroke } from "../../packs/papercraft";
import { gridAround, hull, moments, paint, type Moments, type Pt } from "./plane";
import type { Expect } from "./types";

/** One part as the child drew it, worked out by the eval itself so no check leans on the adapter's reading. */
export interface DrawnPart {
  category: PartTool;
  strokes: Pt[][];
  hull: Pt[];
  box: { x: number; y: number; w: number; h: number };
  /** The filled outline's area, centre and long axis, in drawing px. */
  fill: Moments;
}

export interface Drawn {
  parts: DrawnPart[];
  /** Every part stroke as a filled polygon plus its line, for silhouettes. */
  polygons: Pt[][];
  lines: Pt[][];
  /** Height of the whole drawn monster in px, pen marks left out. */
  height: number;
}

const LIFT_PX = 2;

function boxOf(points: readonly Pt[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

const ends = (s: Stroke) => [s.points[0]!, s.points[s.points.length - 1]!];
const lifted = (a: Stroke, b: Stroke) => ends(a).some((p) => ends(b).some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= LIFT_PX));
function colouredIn(a: Stroke, b: Stroke): boolean {
  const [inner, outer] = [boxOf(a.points), boxOf(b.points)];
  const slack = 0.05 * Math.max(outer.w, outer.h);
  return inner.x >= outer.x - slack && inner.y >= outer.y - slack && inner.x + inner.w <= outer.x + outer.w + slack && inner.y + inner.h <= outer.y + outer.h + slack;
}

/**
 * Splits a drawing into the parts the child meant (Requirement 9.1): each closed loop or scribble of
 * one crayon is a part. Two strokes of one crayon are one part only when the crayon was lifted and
 * put back where it stopped, or when one colours in the other's outline.
 */
function groups(strokes: readonly Stroke[]): Stroke[][] {
  const root = strokes.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
  strokes.forEach((a, i) =>
    strokes.forEach((b, j) => {
      if (j > i && (lifted(a, b) || colouredIn(a, b) || colouredIn(b, a))) root[find(j)] = find(i);
    }),
  );
  const out = new Map<number, Stroke[]>();
  strokes.forEach((s, i) => out.set(find(i), [...(out.get(find(i)) ?? []), s]));
  return [...out.values()];
}

/** The drawing's parts, checked against the case's own count of what the child drew. */
export function drawnOf(drawing: Drawing, expect: Expect): Drawn {
  const inked = drawing.strokes.filter((s) => s.tool !== "pen" && s.points.length > 0);
  const tools = [...new Set(inked.map((s) => s.tool as PartTool))];
  const parts = tools.flatMap((category) =>
    groups(inked.filter((s) => s.tool === category)).map((group): DrawnPart => {
      const strokes = group.map((s) => s.points.map((p) => ({ x: p.x, y: p.y })));
      const points = strokes.flat();
      const grid = gridAround(points, 160);
      return { category, strokes, hull: hull(points), box: boxOf(points), fill: moments(grid, paint(grid, strokes, strokes)) };
    }),
  );
  const counted = new Set([...tools, ...(Object.keys(expect.drawn) as PartTool[])]);
  const off = [...counted].filter((c) => parts.filter((p) => p.category === c).length !== (expect.drawn[c] ?? 0));
  if (off.length > 0) throw new Error(`the eval reads ${off.map((c) => `${parts.filter((p) => p.category === c).length} ${c}`).join(", ")}; expect.drawn says otherwise`);
  const strokes = parts.flatMap((p) => p.strokes);
  return { parts, polygons: strokes, lines: strokes, height: boxOf(strokes.flat()).h };
}
