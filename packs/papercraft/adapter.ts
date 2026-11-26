import type { Dissection, Placement } from "../../core/types";
import { assumed, defaultPlacement, seen, type VisionAdapter } from "../../core/vision";
import { area, bounds, contains, convexHull, segmentDistance, type Box, type Vec2 } from "./geometry";
import { kinds, PART_TOOLS, sides, taxonomy } from "./taxonomy";
import type { Drawing, PaperAttrs, PartTool, ShapeHint, Stroke } from "./types";

export const GROUP_GAP = 0.04;
const THIN_SIDE = 0.03;
const THIN_ASPECT = 4;
const POINTY_BELOW = 0.6;
const ROUND_BELOW = 0.85;
const ROUND_BAND = ROUND_BELOW - POINTY_BELOW;

const diagonal = (d: Drawing) => Math.hypot(d.width, d.height);

function segments(points: readonly Vec2[]): [Vec2, Vec2][] {
  if (points.length === 1) return [[points[0]!, points[0]!]];
  return points.slice(1).map((p, i) => [points[i]!, p]);
}

function boxGap(a: Box, b: Box): number {
  const dx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const dy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.hypot(dx, dy);
}

function strokeGap(a: Stroke, b: Stroke): number {
  const bs = segments(b.points);
  return Math.min(...segments(a.points).flatMap(([p, q]) => bs.map(([r, s]) => segmentDistance(p, q, r, s))));
}

function group(strokes: readonly Stroke[], gap: number): Stroke[][] {
  const root = strokes.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
  const boxes = strokes.map((s) => bounds(s.points));
  strokes.forEach((a, i) =>
    strokes.slice(i + 1).forEach((b, k) => {
      const j = i + 1 + k;
      if (boxGap(boxes[i]!, boxes[j]!) <= gap && strokeGap(a, b) <= gap) root[find(j)] = find(i);
    }),
  );
  const out = new Map<number, Stroke[]>();
  strokes.forEach((s, i) => out.set(find(i), [...(out.get(find(i)) ?? []), s]));
  return [...out.values()];
}

interface Reading {
  hint: ShapeHint;
  confidence: number;
}

function readShape(box: Box, hull: readonly Vec2[], diag: number): Reading {
  const long = Math.max(box.w, box.h);
  const short = Math.min(box.w, box.h);
  const aspect = short === 0 ? Infinity : long / short;
  const fill = box.w * box.h === 0 ? 0 : area(hull) / (box.w * box.h);
  const side = short / diag;
  const byAspect = aspect >= THIN_ASPECT;
  const bySide = side < THIN_SIDE;
  const dAspect = Math.abs(aspect - THIN_ASPECT) / THIN_ASPECT;
  const dSide = Math.abs(side - THIN_SIDE) / THIN_SIDE;
  const thinMargin = byAspect && bySide ? Math.max(dAspect, dSide) : byAspect ? dAspect : dSide;
  const fillMargin = Math.min(Math.abs(fill - POINTY_BELOW), Math.abs(fill - ROUND_BELOW)) / ROUND_BAND;
  const thin = byAspect || bySide;
  const hint: ShapeHint = thin ? "thin" : fill < POINTY_BELOW ? "pointy" : fill < ROUND_BELOW ? "round" : "blocky";
  const margin = thin ? thinMargin : Math.min(dAspect, dSide, fillMargin);
  const confidence = Math.min(1, Math.max(0.3, 0.3 + 1.4 * margin));
  return { hint, confidence: Math.round(confidence * 100) / 100 };
}

const relative = (p: Vec2, box: Box): Vec2 => ({ x: (p.x - box.x) / (box.w || 1), y: (p.y - box.y) / (box.h || 1) });

interface Grouped {
  tool: PartTool;
  id: string;
  label: string;
  box: Box;
  points: Vec2[];
}

function grouped(drawing: Drawing): Grouped[] {
  const gap = GROUP_GAP * diagonal(drawing);
  return PART_TOOLS.flatMap((tool) => {
    const strokes = drawing.strokes.filter((s) => s.tool === tool && s.points.length > 0);
    const groups = group(strokes, gap)
      .map((g) => g.flatMap((s) => s.points))
      .map((points) => ({ points, box: bounds(points) }))
      .sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y);
    return groups.map((g, i) => ({
      tool,
      id: `${tool}-${i + 1}`,
      label: groups.length > 1 ? `${kinds[tool].label} ${i + 1}` : kinds[tool].label,
      ...g,
    }));
  });
}

function artFor(parts: readonly Grouped[], pens: readonly Stroke[]): Map<string, Vec2[][]> {
  const art = new Map<string, Vec2[][]>(parts.map((p) => [p.id, []]));
  const body = parts.find((p) => p.tool === "body");
  for (const pen of pens) {
    const own = bounds(pen.points);
    const host =
      parts.filter((p) => contains(p.box, own)).sort((a, b) => a.box.w * a.box.h - b.box.w * b.box.h)[0] ?? body;
    if (host) art.get(host.id)!.push(pen.points.map((p) => relative(p, host.box)));
  }
  return art;
}

const VIEW_UNSURE = 0.5;
const ROOT_SURE = 0.9;
const INSIDE_SURE = 0.8;
const SIDE_BY_POSITION = 0.8;

const areaOf = (b: Box) => b.w * b.h;
const middle = (b: Box) => b.x + b.w / 2;

function hostOf(part: Grouped, parts: readonly Grouped[]): Grouped | undefined {
  return parts
    .filter((p) => areaOf(p.box) > areaOf(part.box) && contains(p.box, part.box))
    .sort((a, b) => areaOf(a.box) - areaOf(b.box))[0];
}

function placeOf(part: Grouped, root: Grouped, parts: readonly Grouped[], drawing: Drawing): Placement {
  const { box } = part;
  const region = { x: box.x / drawing.width, y: box.y / drawing.height, w: box.w / drawing.width, h: box.h / drawing.height, turn: 0 };
  const host = part === root ? undefined : hostOf(part, parts);
  const parent = part === root ? seen(null, ROOT_SURE) : host ? seen(host.id, INSIDE_SURE) : assumed(root.id);
  const place = defaultPlacement({ taxonomy, sides }, part.tool, region, parent);
  if (part.tool !== "arm" || part === root) return place;
  return { ...place, side: seen(middle(box) < middle(root.box) ? "left" : "right", SIDE_BY_POSITION) };
}

const largest = (parts: readonly Grouped[]) => parts.reduce<Grouped | undefined>((a, b) => (a && areaOf(a.box) >= areaOf(b.box) ? a : b), undefined);

export function readDrawing(drawing: Drawing): Dissection<PaperAttrs> {
  const frame = { view: assumed("front", VIEW_UNSURE) };
  const parts = grouped(drawing);
  const bodies = parts.filter((p) => p.tool === "body");
  const root = largest(bodies) ?? largest(parts);
  if (!root) return { frame, parts: [] };
  const bodyHeightPx = bounds((bodies.length > 0 ? bodies : parts).flatMap((p) => p.points)).h;
  const pens = drawing.strokes.filter((s) => s.tool === "pen" && s.points.length > 0);
  const art = artFor(parts, pens);
  return {
    frame,
    parts: parts.map((p) => {
      const hull = convexHull(p.points);
      const { hint, confidence } = readShape(p.box, hull, diagonal(drawing));
      return {
        id: p.id,
        category: p.tool,
        label: p.label,
        confidence,
        attrs: { box: p.box, hull, hint, art: art.get(p.id)!, bodyHeightPx },
        place: placeOf(p, root, parts, drawing),
      };
    }),
  };
}

export const strokeAdapter: VisionAdapter<Drawing, PaperAttrs> = {
  id: "papercraft-strokes",
  dissect: async (drawing) => readDrawing(drawing),
};
