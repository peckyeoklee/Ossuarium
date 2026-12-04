import { assumed, seen, type Claim, type Dissection } from "./reading";
import { area, axisOf, bounds, convexHull, distance, insideConvex, orientedBox, sub, type Box, type Vec2 } from "./geometry";
import { placeAll } from "./placement";
import { kinds, PART_TOOLS } from "./taxonomy";
import type { Drawing, PartTool, ShapeHint, Stroke, View } from "./types";

export const LIFT_GAP = 0.006;
const COLOURED_IN = 0.8;
const THIN_SIDE = 0.03;
const THIN_ASPECT = 4;
const POINTY_BELOW = 0.6;
const ROUND_BELOW = 0.85;
const ROUND_BAND = ROUND_BELOW - POINTY_BELOW;

const diagonal = (d: Drawing) => Math.hypot(d.width, d.height);

const ends = (s: Stroke) => [s.points[0]!, s.points[s.points.length - 1]!];
const lifted = (a: Stroke, b: Stroke, gap: number) => ends(a).some((p) => ends(b).some((q) => distance(p, q) <= gap));

function colouredIn(inner: readonly Vec2[], outer: readonly Vec2[]): boolean {
  const hull = convexHull(outer);
  if (hull.length < 3 || area(hull) <= area(convexHull(inner))) return false;
  return inner.filter((p) => insideConvex(p, hull)).length >= COLOURED_IN * inner.length;
}

/** Strokes of one crayon as parts: first each run of strokes the crayon was lifted between, then any run that colours in another. */
function group(strokes: readonly Stroke[], gap: number): Stroke[][] {
  const root = strokes.map((_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
  const join = (i: number, j: number) => (root[find(j)] = find(i));
  strokes.forEach((a, i) => strokes.slice(i + 1).forEach((b, k) => lifted(a, b, gap) && join(i, i + 1 + k)));
  const runs = () => {
    const out = new Map<number, number[]>();
    strokes.forEach((_, i) => out.set(find(i), [...(out.get(find(i)) ?? []), i]));
    return [...out.values()];
  };
  const points = (run: number[]) => run.flatMap((i) => strokes[i]!.points);
  const first = runs();
  first.forEach((a, i) =>
    first.slice(i + 1).forEach((b) => {
      if (colouredIn(points(a), points(b)) || colouredIn(points(b), points(a))) join(a[0]!, b[0]!);
    }),
  );
  return runs().map((run) => run.map((i) => strokes[i]!));
}

interface Reading {
  hint: ShapeHint;
  confidence: number;
}

const ELONGATED = 1.3;

/** The part's own frame: along its long axis when it has one, else the page's. */
function frameOf(hull: readonly Vec2[]): { turn: number; long: number; across: number } {
  const { angle, aspect } = axisOf(hull);
  const turn = aspect >= ELONGATED ? angle : 0;
  const { long, across } = orientedBox(hull, turn);
  return { turn, long, across };
}

function readShape(drawn: readonly Vec2[], size: number): Reading {
  const hull = drawn.map((p) => sub(p, drawn[0]!));
  const { long: a, across: b } = frameOf(hull);
  const long = Math.max(a, b);
  const short = Math.min(a, b);
  const aspect = short === 0 ? Infinity : long / short;
  const fill = a * b === 0 ? 0 : area(hull) / (a * b);
  const side = short / size;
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

const DENTED = 0.1;
const CLOSED_GAP = 0.05;

/** The drawn outline of a part made of one closed stroke (its ends meet), without the repeated end point. */
function outlineOf(strokes: readonly Stroke[]): Vec2[] | undefined {
  if (strokes.length !== 1) return undefined;
  const pts = strokes[0]!.points;
  if (pts.length < 4) return undefined;
  const b = bounds(pts);
  const size = Math.max(b.w, b.h, 1e-9);
  const [first, last] = [pts[0]!, pts[pts.length - 1]!];
  if (distance(first, last) > CLOSED_GAP * size) return undefined;
  return distance(first, last) < 1e-9 ? pts.slice(0, -1) : [...pts];
}

/** How deep the outline's deepest dent goes inside its convex hull, as a share of the part's longer side. */
function dentDepth(outline: readonly Vec2[], hull: readonly Vec2[]): number {
  if (hull.length < 3) return 0;
  const b = bounds(outline);
  const size = Math.max(b.w, b.h, 1e-9);
  const toEdge = (p: Vec2) =>
    Math.min(
      ...hull.map((a, i) => {
        const c = hull[(i + 1) % hull.length]!;
        const ab = sub(c, a);
        const len2 = ab.x * ab.x + ab.y * ab.y || 1e-9;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / len2));
        return distance(p, { x: a.x + ab.x * t, y: a.y + ab.y * t });
      }),
    );
  return Math.max(...outline.map(toEdge)) / size;
}

/**
 * A shape with a deep dent in its edge (a bat wing's scallops, a ghost's wavy hem) is cut flat: folding
 * would lose the dents. Its confidence grows with how far the dent is from the line between the two.
 */
function readDents(depth: number): Reading | null {
  if (depth < DENTED) return null;
  const confidence = Math.min(1, Math.max(0.3, 0.3 + (1.4 * (depth - DENTED)) / DENTED));
  return { hint: "thin", confidence: Math.round(confidence * 100) / 100 };
}

const relative = (p: Vec2, box: Box): Vec2 => ({ x: (p.x - box.x) / (box.w || 1), y: (p.y - box.y) / (box.h || 1) });

interface Grouped {
  tool: PartTool;
  id: string;
  label: string;
  box: Box;
  points: Vec2[];
  strokes: Stroke[];
}

function grouped(drawing: Drawing): Grouped[] {
  const gap = LIFT_GAP * diagonal(drawing);
  return PART_TOOLS.flatMap((tool) => {
    const strokes = drawing.strokes.filter((s) => s.tool === tool && s.points.length > 0);
    const groups = group(strokes, gap)
      .map((g) => ({ strokes: g, points: g.flatMap((s) => s.points) }))
      .map((g) => ({ ...g, box: bounds(g.points) }))
      .sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y);
    return groups.map((g, i) => ({
      tool,
      id: `${tool}-${i + 1}`,
      label: groups.length > 1 ? `${kinds[tool].label} ${i + 1}` : kinds[tool].label,
      ...g,
    }));
  });
}

const boxArea = (b: Box) => b.w * b.h;

function sharedArea(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w >= 0 && h >= 0 ? Math.max(w * h, 1e-9) : 0;
}

/** Each pen stroke goes on the part its box overlaps most, the smaller part on a tie, else on the body. */
function artFor(parts: readonly Grouped[], pens: readonly Stroke[]): Map<string, Vec2[][]> {
  const art = new Map<string, Vec2[][]>(parts.map((p) => [p.id, []]));
  const body = parts.find((p) => p.tool === "body");
  for (const pen of pens) {
    const own = bounds(pen.points);
    const host =
      parts
        .filter((p) => sharedArea(p.box, own) > 0)
        .sort((a, b) => sharedArea(b.box, own) - sharedArea(a.box, own) || boxArea(a.box) - boxArea(b.box))[0] ?? body;
    if (host) art.get(host.id)!.push(pen.points.map((p) => relative(p, host.box)));
  }
  return art;
}

const SURE_VIEW = 0.8;
const LEANING_VIEW = 0.65;
const UNSURE_VIEW = 0.5;
const SIDEWAYS = 1.4;
const LONG_SIDEWAYS = 2;
const UPRIGHT = 0.9;

/**
 * Which way the monster faces, read from its body and head: a body much wider than tall with the head
 * off one end is walking sideways; a body at least about as tall as wide with the head above it is
 * looking at you. Anything else is a guess the app asks about.
 */
function viewOf(parts: readonly Grouped[]): Claim<View> {
  const body = parts.filter((p) => p.tool === "body").sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
  if (!body) return assumed("front", UNSURE_VIEW);
  const head = parts.filter((p) => p.tool === "head").sort((a, b) => boxArea(b.box) - boxArea(a.box))[0];
  const { box } = body;
  const aspect = box.w / Math.max(box.h, 1e-9);
  const headX = head ? head.box.x + head.box.w / 2 : box.x + box.w / 2;
  const headY = head ? head.box.y + head.box.h / 2 : box.y;
  const atEnd = Math.abs(headX - (box.x + box.w / 2)) > box.w / 4;
  if (aspect >= SIDEWAYS && (atEnd || !head)) return seen("side", aspect >= LONG_SIDEWAYS ? SURE_VIEW : LEANING_VIEW);
  if (aspect <= 1 / UPRIGHT + 0.2 && headY < box.y + box.h / 4 && !atEnd) return seen("front", aspect <= 1 / UPRIGHT ? SURE_VIEW : LEANING_VIEW);
  return assumed("front", UNSURE_VIEW);
}

export function readDrawing(drawing: Drawing): Dissection {
  const parts = grouped(drawing);
  const frame = { view: viewOf(parts) };
  if (parts.length === 0) return { frame, parts: [] };
  const all = bounds(parts.flatMap((p) => p.points));
  const size = Math.hypot(all.w, all.h);
  const pens = drawing.strokes.filter((s) => s.tool === "pen" && s.points.length > 0);
  const art = artFor(parts, pens);
  const read = parts.map((p) => {
    const hull = convexHull(p.points);
    const { box } = p;
    const region = { x: box.x / drawing.width, y: box.y / drawing.height, w: box.w / drawing.width, h: box.h / drawing.height, turn: frameOf(hull).turn };
    return { p, hull, region };
  });
  const places = placeAll(
    read.map(({ p, hull, region }) => ({ id: p.id, category: p.tool, box: p.box, hull, region })),
    frame.view.value,
  );
  return {
    frame,
    parts: read.map(({ p, hull }) => {
      const outline = outlineOf(p.strokes);
      const { hint, confidence } = (outline && readDents(dentDepth(outline, hull))) || readShape(hull, size);
      return {
        id: p.id,
        category: p.tool,
        label: p.label,
        confidence,
        attrs: { box: p.box, hull, hint, art: art.get(p.id)!, ...(outline ? { outline } : {}) },
        place: places.get(p.id)!,
      };
    }),
  };
}
