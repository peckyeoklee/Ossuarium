import { distance, sides, type Vec2 } from "../geometry";
import type { Edge, Face, Net } from "../types";
import { ATTACH_LABEL, fromUnfolding, normalise, tabPoly } from "./build";
import { boxUnfolding, hexprismUnfolding, pyramidUnfolding, triprismUnfolding } from "./shapes";

export type NetSpec =
  | { shape: "box"; w: number; h: number; d: number }
  | { shape: "pyramid"; base: number; height: number }
  | { shape: "triprism"; base: number; height: number; length: number }
  | { shape: "hexprism"; width: number; depth: number; length: number; lying: boolean }
  | { shape: "cutout"; outline: Vec2[] };

export const BASE_JOIN = "base";

function cutoutNet(partId: string, outline: Vec2[], tabDepth: number): Net {
  const face: Face = { id: "front", poly: outline, front: true };
  const ss = sides(outline);
  const down = ([a, b]: [Vec2, Vec2]) => (a.x - b.x) / distance(a, b);
  const base = ss.reduce((best, s, i) => {
    const gain = down(s) - down(ss[best]!);
    return gain > 1e-9 || (gain > -1e-9 && distance(...s) > distance(...ss[best]!)) ? i : best;
  }, 0);
  const edges: Edge[] = ss.map(([a, b], i) => (i === base ? { a, b, kind: "cut", join: BASE_JOIN } : { a, b, kind: "cut" }));
  const [a, b] = ss[base]!;
  return normalise({
    partId,
    shape: "cutout",
    faces: [face],
    edges,
    tabs: [{ poly: tabPoly([face], a, b, tabDepth), join: BASE_JOIN, label: "" }],
    attach: { join: BASE_JOIN, label: ATTACH_LABEL },
  });
}

export function buildNet(partId: string, spec: NetSpec, tabDepth: number): Net {
  switch (spec.shape) {
    case "box":
      return fromUnfolding(partId, boxUnfolding(spec.w, spec.h, spec.d), tabDepth);
    case "pyramid":
      return fromUnfolding(partId, pyramidUnfolding(spec.base, spec.height), tabDepth);
    case "triprism":
      return fromUnfolding(partId, triprismUnfolding(spec.base, spec.height, spec.length), tabDepth);
    case "hexprism":
      return fromUnfolding(partId, hexprismUnfolding(spec.width, spec.depth, spec.length, spec.lying), tabDepth);
    case "cutout":
      return cutoutNet(partId, spec.outline, tabDepth);
  }
}
