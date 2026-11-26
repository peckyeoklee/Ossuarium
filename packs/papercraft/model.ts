import type { Part, Skill } from "../../core/types";
import { axisOf, bounds, distance, dot3, meanOutline, normal3, orientedBox, sides, turnZ, v3, vec, type Vec2 } from "./geometry";
import { awayFrom, glued, poseOf, scaleOf, TOWARDS_PARENT, type Laid } from "./layout";
import type { Attach } from "./nets";
import { solidOf } from "./nets/solids";
import { kinds, type PartKind } from "./taxonomy";
import type { NetSpec, PaperAttrs, PartTool, Shape, ShapeHint, Side, SolidFace, View } from "./types";

const ELONGATED = 1.3;
const SNAP = (12 * Math.PI) / 180;
const MIN_MM = 1;

/** One part as the paper model builds it, before an option is picked. Lengths in mm, angles in model axes (y up). */
export interface Sized {
  part: Part<PaperAttrs>;
  mmPerPx: number;
  /** The middle of the part's own box on the page, and how far gluing moves it, canvas px. */
  centre: Vec2;
  shift: Vec2;
  /** A box or hexagon prism lies along `turn`, `w` along it and `h` across. */
  turn: number;
  w: number;
  h: number;
  /** A pyramid or triangle prism points along `point`, `along` long and `across` wide at its base. */
  point: number;
  along: number;
  across: number;
  depth: number;
  /** The drawn outline, mm from the drawn box's top-left, y down. */
  outline: Vec2[];
}

const DIRECTIONS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/** The way a pointed part points: along its long axis if it has one, square to the page if not, whichever leads away from its parent. */
function pointing(hull: readonly Vec2[], away: Vec2): number {
  const { angle, aspect } = axisOf(hull);
  const off = Math.min(angle % (Math.PI / 2), Math.PI / 2 - (angle % (Math.PI / 2)));
  const snapped = off <= SNAP ? Math.round(angle / (Math.PI / 2)) * (Math.PI / 2) : angle;
  const candidates = aspect >= ELONGATED ? [-snapped, Math.PI - snapped] : DIRECTIONS;
  return candidates.reduce((best, a) => (Math.cos(a) * away.x + Math.sin(a) * away.y > Math.cos(best) * away.x + Math.sin(best) * away.y ? a : best));
}

function depthOf(category: PartTool, w: number, h: number, view: View): number {
  const fold = kinds[category].fold;
  if (!fold) return 0;
  if (view === "side" && (category === "body" || category === "head")) return fold.depth(Math.min(w, h), Math.max(w, h));
  return fold.depth(w, h);
}

const centreOf = (part: Part<PaperAttrs>) => {
  const { box } = part.attrs;
  return vec(box.x + box.w / 2, box.y + box.h / 2);
};

function sizeOne(part: Part<PaperAttrs>, laid: Laid, byId: Map<string, Part<PaperAttrs>>, mmPerPx: number, view: View): Sized {
  const { hull, box } = part.attrs;
  const pose = poseOf(hull);
  const parent = part.place.parent.value === null ? undefined : byId.get(part.place.parent.value);
  const point = pointing(hull, parent ? awayFrom(centreOf(part), centreOf(parent)) : vec(0, 1));
  const pointed = orientedBox(hull, -point);
  const w = Math.max(MIN_MM, pose.w * mmPerPx);
  const h = Math.max(MIN_MM, pose.h * mmPerPx);
  return {
    part,
    mmPerPx,
    centre: pose.centre,
    shift: laid.shift,
    turn: pose.turn,
    w,
    h,
    point,
    along: Math.max(MIN_MM, pointed.long * mmPerPx),
    across: Math.max(MIN_MM, pointed.across * mmPerPx),
    depth: Math.max(MIN_MM, depthOf(part.category as PartTool, w, h, view)),
    outline: hull.map((p) => vec((p.x - box.x) * mmPerPx, (p.y - box.y) * mmPerPx)),
  };
}

const mean = (a: number, b: number) => (a + b) / 2;
/** The mean of two axis angles, which repeat every half turn. */
const axisMean = (a: number, b: number) => {
  const m = Math.atan2(Math.sin(2 * a) + Math.sin(2 * b), Math.cos(2 * a) + Math.cos(2 * b)) / 2;
  return m > 0 ? m - Math.PI : m;
};
const mirrored = (outline: readonly Vec2[]) => outline.map((p) => vec(-p.x, p.y)).reverse();
/** An outline moved so its box starts at the origin. */
const homed = (outline: readonly Vec2[]) => {
  const b = bounds(outline);
  return outline.map((p) => vec(p.x - b.x, p.y - b.y));
};

/**
 * Mirror twins are one piece made twice: both get the mean size, mirror-image angles in a front view and
 * the same angles in a side view, and a flat outline halfway between the two, mirrored for the second.
 */
function shareTwins(a: Sized, b: Sized, view: View): [Sized, Sized] {
  const front = view === "front";
  const turn = front ? axisMean(a.turn, -b.turn) : axisMean(a.turn, b.turn);
  const point = front ? Math.atan2(mean(Math.sin(a.point), Math.sin(b.point)), mean(Math.cos(a.point), -Math.cos(b.point))) : a.point;
  const common = {
    w: mean(a.w, b.w),
    h: mean(a.h, b.h),
    along: mean(a.along, b.along),
    across: mean(a.across, b.across),
    depth: mean(a.depth, b.depth),
  };
  const shared = meanOutline(a.outline, front ? mirrored(b.outline) : b.outline);
  return [
    { ...a, ...common, turn, point, outline: homed(shared) },
    { ...b, ...common, turn: front && turn !== 0 ? -Math.PI - turn : turn, point: front ? Math.PI - point : point, outline: homed(front ? mirrored(shared) : shared) },
  ];
}

const HINT_SHAPE: Record<ShapeHint, Shape> = { blocky: "box", round: "hexprism", pointy: "pyramid", thin: "cutout" };

/** The shape that matches what was drawn: the hint's shape among the part's folds, else a flat cut-out. */
export const bestShape = (kind: PartKind, hint: ShapeHint): Shape => (kind.fold ? HINT_SHAPE[hint] : "cutout");

/** How far a shape drifts from what was drawn: a box loses a round outline's curve, which a flat cut-out keeps. */
export function simplification(shape: Shape, best: Shape, hint: ShapeHint): number {
  if (shape === best) return 0;
  if (hint === "round" && shape === "box") return 4;
  if (hint === "round" && shape === "cutout") return 3;
  return shape === "cutout" ? 4 : 2;
}

/** Simplification points for growing a drawn outline: one per 41% it grew, rounded. */
export const growthCost = (by: number) => Math.round(2 * Math.log2(by));

export type FoldShape = Exclude<Shape, "cutout">;
export const FOLD_SKILL: Record<FoldShape, Skill> = { box: 1, pyramid: 2, triprism: 2, hexprism: 3 };

const GROWTH_ROUNDS = 4;

/**
 * Every part sized and glued for the given view and monster height. A part grows in the layout as its
 * cheapest option would grow to reach the age band's minimum, so the monster built from the cheapest
 * options stands at the asked height.
 */
export function sizeAll(parts: readonly Part<PaperAttrs>[], view: View, heightMm: number, band?: { minEdge: number; skill: Skill }): Map<string, Sized> {
  let laid = glued(parts);
  let sized = sizeWith(parts, view, scaleOf(laid, heightMm), laid);
  for (let round = 0; round < GROWTH_ROUNDS && band; round++) {
    const likely = new Map(
      [...sized].map(([id, size]) => {
        const kind = kinds[size.part.category as PartTool];
        const { hint } = size.part.attrs;
        const best = bestShape(kind, hint);
        const cheapest = [...(kind.fold?.shapes ?? []).filter((shape) => FOLD_SKILL[shape as FoldShape] <= band.skill), "cutout" as const]
          .map((shape) => ({ shape, by: grown(specFor(shape, size), band.minEdge).by }))
          .map((o) => ({ ...o, cost: simplification(o.shape, best, hint) + growthCost(o.by) }))
          .sort((a, b) => a.cost - b.cost || (a.shape === "cutout" ? -1 : b.shape === "cutout" ? 1 : 0))[0]!;
        return [id, cheapest];
      }),
    );
    const growth = new Map([...likely].map(([id, o]) => [id, o.by]));
    const cards = new Set([...likely].filter(([, o]) => o.shape === "cutout").map(([id]) => id));
    laid = glued(parts, growth, cards);
    sized = sizeWith(parts, view, scaleOf(laid, heightMm), laid);
  }
  return sized;
}

/** Every part sized at a known scale, as a plan's nets were. */
export function sizeWith(parts: readonly Part<PaperAttrs>[], view: View, mmPerPx: number, laid = glued(parts)): Map<string, Sized> {
  const byId = new Map(parts.map((p) => [p.id, p]));
  const sized = new Map(parts.map((p) => [p.id, sizeOne(p, laid.get(p.id)!, byId, mmPerPx, view)]));
  for (const part of parts) {
    const twin = part.place.twin;
    if (twin === null || part.id > twin || !sized.has(twin)) continue;
    const [a, b] = shareTwins(sized.get(part.id)!, sized.get(twin)!, view);
    sized.set(a.part.id, a).set(b.part.id, b);
  }
  return sized;
}

export function specFor(shape: Shape, size: Sized): NetSpec {
  switch (shape) {
    case "box":
      return { shape, w: size.w, h: size.h, d: size.depth };
    case "pyramid":
      return { shape, base: size.across, height: size.along };
    case "triprism":
      return { shape, base: size.across, height: size.along, length: size.depth };
    case "hexprism":
      return { shape, width: size.w, depth: size.h, length: size.depth, lying: false, facing: true };
    case "cutout":
      return { shape, outline: size.outline };
  }
}

/**
 * A fold net's faces must each be at least the age band's minimum along their longer side, so a child
 * can hold and crease them. A net that falls short grows: its depth first, which the drawing does not
 * show, then its drawn outline, keeping its shape. Returns the grown spec and how much the outline grew.
 */
export function grown(spec: NetSpec, min: number): { spec: NetSpec; by: number } {
  const need = (longest: number) => Math.max(1, min / longest);
  switch (spec.shape) {
    case "box": {
      const by = need(Math.max(spec.w, spec.h));
      return { spec: { ...spec, w: spec.w * by, h: spec.h * by, d: Math.max(spec.d, min) }, by };
    }
    case "hexprism": {
      const by = need(Math.max(spec.width / 2, Math.hypot(spec.width / 4, spec.depth / 2)));
      return { spec: { ...spec, width: spec.width * by, depth: spec.depth * by, length: Math.max(spec.length, min) }, by };
    }
    case "pyramid": {
      const by = need(spec.base);
      return { spec: { ...spec, base: spec.base * by, height: spec.height * by }, by };
    }
    case "triprism": {
      const by = need(Math.max(spec.base, Math.hypot(spec.height, spec.base / 2)));
      return { spec: { ...spec, base: spec.base * by, height: spec.height * by, length: Math.max(spec.length, min) }, by };
    }
    case "cutout":
      return { spec, by: 1 };
  }
}

/** The angle a folded solid is turned by about z: pointed shapes so their tip leads, the rest along the part's axis. */
const turnOf = (spec: NetSpec, size: Sized) =>
  spec.shape === "pyramid" || spec.shape === "triprism" ? size.point - Math.PI / 2 : spec.shape === "cutout" ? 0 : size.turn;

/** The solid a net folds into, turned the way its part lies, centred on its own box. */
export function posed(spec: NetSpec, size: Sized): SolidFace[] {
  const own = spec.shape === "cutout" ? bounds(spec.outline) : { w: 0, h: 0 };
  const angle = turnOf(spec, size);
  return solidOf(spec, { w: own.w, h: own.h }).map((f) => ({ ...f, poly: f.poly.map((p) => turnZ(p, angle)) }));
}

/** The way from a part to its parent in model axes. */
export function towardsParent(side: Side) {
  const u = TOWARDS_PARENT[side];
  return side === "front" ? v3(0, 0, -1) : side === "back" ? v3(0, 0, 1) : v3(u.x, -u.y, 0);
}

/** What glues a net to its parent: the face that faces it, or a cut-out's tab on the side of its outline nearest it; a cut-out on a front or back lies flat on it. */
export function attachFor(spec: NetSpec, size: Sized, side: Side): Attach {
  const to = towardsParent(side);
  if (spec.shape === "cutout") {
    if (side === "front" || side === "back") return { face: "front" };
    const u = TOWARDS_PARENT[side];
    const facing = sides(spec.outline).map(([a, b]) => ((b.y - a.y) * u.x - (b.x - a.x) * u.y) / Math.max(distance(a, b), 1e-9));
    const bestFacing = Math.max(...facing);
    const near = facing.map((f, i) => ({ f, i, len: distance(...sides(spec.outline)[i]!) })).filter(({ f }) => f >= bestFacing - 0.05);
    return { side: near.sort((a, b) => b.len - a.len)[0]!.i };
  }
  const faces = posed(spec, size).filter((f) => f.id !== undefined);
  const normal = (f: SolidFace) => {
    const n = normal3(f.poly);
    return dot3(n, to) / Math.max(Math.sqrt(dot3(n, n)), 1e-9);
  };
  return { face: faces.reduce((best, f) => (normal(f) > normal(best) ? f : best)).id! };
}
