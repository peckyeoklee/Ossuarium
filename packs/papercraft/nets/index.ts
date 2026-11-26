import { distance, sides, type Vec2 } from "../geometry";
import type { Edge, Face, Net, NetSpec } from "../types";
import { ATTACH_LABEL, fromUnfolding, normalise, tabPoly, type Pieces } from "./build";
import { boxUnfolding, hexprismUnfolding, pyramidUnfolding, triprismUnfolding } from "./shapes";

export const BASE_JOIN = "base";

function cutoutPieces(outline: Vec2[], tabDepth: number): Pieces {
  const face: Face = { id: "front", poly: outline, front: true };
  const ss = sides(outline);
  const down = ([a, b]: [Vec2, Vec2]) => (a.x - b.x) / distance(a, b);
  const base = ss.reduce((best, s, i) => {
    const gain = down(s) - down(ss[best]!);
    return gain > 1e-9 || (gain > -1e-9 && distance(...s) > distance(...ss[best]!)) ? i : best;
  }, 0);
  const edges: Edge[] = ss.map(([a, b], i) => (i === base ? { a, b, kind: "cut", join: BASE_JOIN } : { a, b, kind: "cut" }));
  const [a, b] = ss[base]!;
  return {
    faces: [face],
    edges,
    tabs: [{ poly: tabPoly([face], a, b, tabDepth), join: BASE_JOIN, label: "" }],
    attach: { join: BASE_JOIN, label: ATTACH_LABEL },
  };
}

function pieces(spec: NetSpec, tabDepth: number): Pieces {
  switch (spec.shape) {
    case "box":
      return fromUnfolding(boxUnfolding(spec.w, spec.h, spec.d), tabDepth);
    case "pyramid":
      return fromUnfolding(pyramidUnfolding(spec.base, spec.height), tabDepth);
    case "triprism":
      return fromUnfolding(triprismUnfolding(spec.base, spec.height, spec.length), tabDepth);
    case "hexprism":
      return fromUnfolding(hexprismUnfolding(spec.width, spec.depth, spec.length, spec.lying), tabDepth);
    case "cutout":
      return cutoutPieces(spec.outline, tabDepth);
  }
}

export function buildNet(partId: string, spec: NetSpec, tabDepth: number, mmPerPx: number): Net {
  return normalise({ partId, spec, mmPerPx, ...pieces(spec, tabDepth) });
}
