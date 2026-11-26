import type { Part } from "../../core/types";
import { add, add3, contains, convexHull, length, normal3, scale, separation, slide, sub, unit, v3, vec, type Box, type Vec2 } from "./geometry";
import { solidOf } from "./nets/solids";
import { theme } from "./theme";
import type { Net, PaperAttrs, PaperPlan, Solid, SolidFace } from "./types";

const LIFT_MM = 0.5;
const GLUE_MM = 1;

interface Piece {
  part: Part<PaperAttrs>;
  net: Net;
  local: SolidFace[];
  drawn: Vec2;
}

const boxOf = (p: Piece) => p.part.attrs.box;
const area = (b: Box) => b.w * b.h;
const centre = (b: Box): Vec2 => vec(b.x + b.w / 2, b.y + b.h / 2);
const tint = (category: string) => theme.tokens[`crayon${category[0]!.toUpperCase()}${category.slice(1)}`]!;

function hostOf(piece: Piece, pieces: readonly Piece[]): Piece | undefined {
  const box = boxOf(piece);
  return pieces
    .filter((p) => area(boxOf(p)) > area(box) && contains(boxOf(p), box))
    .sort((a, b) => area(boxOf(a)) - area(boxOf(b)))[0];
}

const footprint = (p: Piece, at: Vec2) => convexHull(p.local.flatMap((f) => f.poly.map((q) => vec(q.x + at.x, q.y + at.y))));

function glue(body: Piece, free: readonly Piece[]): Map<Piece, Vec2> {
  const at = new Map<Piece, Vec2>([[body, body.drawn]]);
  let left = [...free];
  while (left.length > 0) {
    const pairs = left.flatMap((p) => [...at].map(([q, where]) => ({ p, mine: footprint(p, p.drawn), theirs: footprint(q, where), where })));
    const { p, mine, theirs, where } = pairs.reduce((a, b) =>
      length(separation(b.mine, b.theirs)) < length(separation(a.mine, a.theirs)) ? b : a,
    );
    const move = slide(mine, theirs, sub(where, p.drawn)) ?? separation(mine, theirs);
    at.set(p, add(p.drawn, length(move) > 1e-9 ? add(move, scale(unit(move), GLUE_MM)) : move));
    left = left.filter((q) => q !== p);
  }
  return at;
}

function zOnFace(face: SolidFace, x: number, y: number): number {
  const n = normal3(face.poly);
  const p = face.poly[0]!;
  return p.z - (n.x * (x - p.x) + n.y * (y - p.y)) / n.z;
}

export function previewSolids(plan: PaperPlan): Solid[] {
  const built = plan.chosen.flatMap(({ part, option }) => (option.payload ? [{ part, net: option.payload }] : []));
  const body = built.find((b) => b.part.category === "body") ?? built[0];
  if (!body) return [];
  const origin = centre(body.part.attrs.box);
  const pieces: Piece[] = built.map(({ part, net }) => {
    const { box } = part.attrs;
    const s = net.mmPerPx;
    const c = centre(box);
    return { part, net, local: solidOf(net.spec, { w: box.w * s, h: box.h * s }), drawn: vec((c.x - origin.x) * s, (origin.y - c.y) * s) };
  });
  const root = pieces[built.indexOf(body)]!;
  const hosts = new Map(
    pieces.flatMap((p) => {
      const host = p === root ? undefined : hostOf(p, pieces);
      return host ? [[p, host] as const] : [];
    }),
  );
  const at = glue(root, pieces.filter((p) => p !== root && !hosts.has(p)));
  const placed = new Map<Piece, SolidFace[]>();

  for (const piece of [...pieces].sort((a, b) => area(boxOf(b)) - area(boxOf(a)))) {
    const host = hosts.get(piece);
    const where = host ? add(piece.drawn, sub(at.get(host)!, host.drawn)) : at.get(piece)!;
    at.set(piece, where);
    const hostFront = host && placed.get(host)!.find((f) => f.front);
    const back = Math.min(...piece.local.flatMap((f) => f.poly.map((p) => p.z)));
    const z = hostFront ? zOnFace(hostFront, where.x, where.y) + LIFT_MM - back : 0;
    placed.set(piece, piece.local.map((f) => ({ ...f, poly: f.poly.map((p) => add3(p, v3(where.x, where.y, z))) })));
  }

  return pieces.map((piece): Solid => {
    const faces = placed.get(piece)!;
    const { art } = piece.part.attrs;
    return {
      partId: piece.part.id,
      label: piece.part.label,
      tint: tint(piece.part.category),
      faces,
      ...(art.length > 0 && { art: { face: faces.findIndex((f) => f.front), strokes: art } }),
    };
  });
}
