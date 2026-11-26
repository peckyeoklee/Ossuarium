import type { Objective } from "../../core/pack";
import type { Excluded, Judged, Option, Part, Skill } from "../../core/types";
import { fitsSheet } from "./checks";
import { ageBands, type AgeBand } from "./difficulty";
import { area, distance, sides, simplifyConvex, vec, type Vec2 } from "./geometry";
import { buildNet } from "./nets";
import { kinds, type PartKind } from "./taxonomy";
import type { Net, NetSpec, PaperAttrs, PaperSettings, PartTool, Payload, Shape, ShapeHint, Tier } from "./types";

export const SMALL_FACES = "faces too small for this age; make the monster bigger";
export const TOO_BIG = "too big for one sheet; pick a smaller monster";

export const objective: Objective = {
  label: "Simplification",
  unit: "points",
  format: (n) => `${n} ${n === 1 ? "point" : "points"}`,
};

const SKIP_COST = 10;
const MIN_MM = 1;

type FoldShape = Exclude<Shape, "cutout">;

const FOLD_SKILL: Record<FoldShape, Skill> = { box: 1, pyramid: 2, triprism: 2, hexprism: 3 };
const SHAPE_NAME: Record<FoldShape, string> = {
  box: "box",
  pyramid: "pyramid",
  triprism: "triangle prism",
  hexprism: "hexagon prism",
};
const HINT_SHAPE: Record<ShapeHint, Shape> = { blocky: "box", round: "hexprism", pointy: "pyramid", thin: "cutout" };

const bestShape = (kind: PartKind, hint: ShapeHint): Shape => (kind.fold ? HINT_SHAPE[hint] : "cutout");

function simplification(shape: Shape, best: Shape): number {
  if (shape === best) return 0;
  return shape === "cutout" ? 4 : 2;
}

interface Size {
  mmPerPx: number;
  w: number;
  h: number;
  depth: number;
  outline: Vec2[];
}

function sizeOf(attrs: PaperAttrs, kind: PartKind, settings: PaperSettings): Size {
  const mmPerPx = (settings.heightCm * 10) / Math.max(1, attrs.bodyHeightPx);
  const w = Math.max(MIN_MM, attrs.box.w * mmPerPx);
  const h = Math.max(MIN_MM, attrs.box.h * mmPerPx);
  const drawn = attrs.hull.map((p) => vec((p.x - attrs.box.x) * mmPerPx, (p.y - attrs.box.y) * mmPerPx));
  const outline = drawn.length >= 3 && area(drawn) > 0 ? drawn : [vec(0, 0), vec(w, 0), vec(w, h), vec(0, h)];
  return { mmPerPx, w, h, depth: kind.fold ? Math.max(MIN_MM, kind.fold.depth(w, h)) : 0, outline };
}

function specFor(shape: Shape, size: Size, band: AgeBand): NetSpec {
  const { w, h, depth } = size;
  switch (shape) {
    case "box":
      return { shape, w, h, d: depth };
    case "pyramid":
      return { shape, base: w, height: h };
    case "triprism":
      return { shape, base: w, height: h, length: depth };
    case "hexprism":
      return { shape, width: Math.min(w, h), depth, length: Math.max(w, h), lying: w > h };
    case "cutout":
      return { shape, outline: simplifyConvex(size.outline, band.minEdge) };
  }
}

const shortestFaceSide = (net: Net) => Math.min(...net.faces.flatMap((f) => sides(f.poly).map(([a, b]) => distance(a, b))));

const perimeter = (poly: readonly Vec2[]) => sides(poly).reduce((s, [a, b]) => s + distance(a, b), 0);

function estimatedMinutes(net: Net, band: AgeBand): number {
  const cutEdges = net.edges.filter((e) => e.kind === "cut").reduce((s, e) => s + distance(e.a, e.b), 0);
  const tabsOutline = net.tabs.reduce((s, t) => s + perimeter(t.poly) - 2 * distance(t.poly[0]!, t.poly[1]!), 0);
  const seconds = (cutEdges + tabsOutline) / band.cutMmPerSecond + net.tabs.length * band.secondsPerTab;
  return Math.ceil(seconds / 60 + 1);
}

function stepFor(part: Part<PaperAttrs>, shape: Shape, net: Net, minutes: number): string {
  const finish = part.category === "body" ? "stand it up" : "glue it to the monster";
  const letters = net.tabs.map((t) => t.label).filter((l) => l !== "");
  const tabs = letters.length > 0 ? `, glue tabs ${letters[0]} to ${letters[letters.length - 1]} to their matching letters` : "";
  const what = shape === "cutout" ? "flat shape, fold the base tab back" : `${SHAPE_NAME[shape]}, fold on the dashed lines${tabs}`;
  return `${part.label}: cut out the ${what}, then ${finish} (about ${minutes} min, estimated)`;
}

function paperOption(part: Part<PaperAttrs>, shape: Shape, best: Shape, size: Size, band: AgeBand): Option<Tier, Payload> {
  const net = buildNet(part.id, specFor(shape, size, band), band.tabDepth, size.mmPerPx);
  const minutes = estimatedMinutes(net, band);
  const fold = shape !== "cutout";
  return {
    id: `${part.id}:${fold ? shape : "flat"}`,
    partId: part.id,
    tier: fold ? "fold" : "flat",
    label: fold ? `Fold a ${SHAPE_NAME[shape]}` : "Flat cut-out",
    cost: simplification(shape, best),
    minutes,
    skill: fold ? FOLD_SKILL[shape] : 1,
    steps: [stepFor(part, shape, net, minutes)],
    payload: net,
  };
}

const skipOption = (part: Part<PaperAttrs>): Option<Tier, Payload> => ({
  id: `${part.id}:skip`,
  partId: part.id,
  tier: "skip",
  label: "Leave it off",
  cost: SKIP_COST,
  minutes: 0,
  skill: 1,
  steps: [`${part.label}: leave it off`],
  payload: null,
});

export async function judge(part: Part<PaperAttrs>, settings: PaperSettings): Promise<Judged<Tier, Payload>> {
  const kind = kinds[part.category as PartTool];
  const band = ageBands[settings.ageBand];
  const size = sizeOf(part.attrs, kind, settings);
  const best = bestShape(kind, part.attrs.hint);
  const shapes: Shape[] = [...(kind.fold?.shapes ?? []), "cutout"];
  const paper = shapes.map((shape) => paperOption(part, shape, best, size, band));
  const why = (net: Net) => (shortestFaceSide(net) < band.minEdge ? SMALL_FACES : !fitsSheet(net) ? TOO_BIG : null);
  const judged = paper.map((option) => ({ option, reason: why(option.payload!) }));
  const excluded = judged.flatMap(({ option, reason }): Excluded<Tier, Payload>[] => (reason ? [{ option, reason }] : []));
  return {
    options: [...judged.filter((j) => j.reason === null).map((j) => j.option), ...(kind.skippable ? [skipOption(part)] : [])],
    excluded,
  };
}
