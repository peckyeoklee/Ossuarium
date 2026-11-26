import type { Part } from "../../core/types";
import { add3, contains, normal3, v3, type Box, type Vec2, type Vec3 } from "./geometry";
import { solidOf } from "./nets/solids";
import { theme } from "./theme";
import type { Net, PaperAttrs, PaperPlan, Solid, SolidFace } from "./types";

const LIFT_MM = 0.5;

interface Piece {
  part: Part<PaperAttrs>;
  net: Net;
}

const boxOf = (p: Piece) => p.part.attrs.box;
const area = (b: Box) => b.w * b.h;
const centre = (b: Box): Vec2 => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const tint = (category: string) => theme.tokens[`crayon${category[0]!.toUpperCase()}${category.slice(1)}`]!;

function hostOf(piece: Piece, pieces: readonly Piece[]): Piece | undefined {
  const box = boxOf(piece);
  return pieces
    .filter((p) => area(boxOf(p)) > area(box) && contains(boxOf(p), box))
    .sort((a, b) => area(boxOf(a)) - area(boxOf(b)))[0];
}

function zOnFace(face: SolidFace, x: number, y: number): number {
  const n = normal3(face.poly);
  const p = face.poly[0]!;
  return p.z - (n.x * (x - p.x) + n.y * (y - p.y)) / n.z;
}

const moved = (faces: SolidFace[], by: Vec3): SolidFace[] => faces.map((f) => ({ ...f, poly: f.poly.map((p) => add3(p, by)) }));

export function previewSolids(plan: PaperPlan): Solid[] {
  const pieces: Piece[] = plan.chosen.flatMap(({ part, option }) => (option.payload ? [{ part, net: option.payload }] : []));
  const body = pieces.find((p) => p.part.category === "body") ?? pieces[0];
  if (!body) return [];
  const origin = centre(boxOf(body));
  const placed = new Map<Piece, SolidFace[]>();

  for (const piece of [...pieces].sort((a, b) => area(boxOf(b)) - area(boxOf(a)))) {
    const box = boxOf(piece);
    const s = piece.net.mmPerPx;
    const c = centre(box);
    const x = (c.x - origin.x) * s;
    const y = (origin.y - c.y) * s;
    const local = solidOf(piece.net.spec, { w: box.w * s, h: box.h * s });
    const host = hostOf(piece, pieces);
    const hostFront = host && placed.get(host)!.find((f) => f.front);
    const back = Math.min(...local.flatMap((f) => f.poly.map((p) => p.z)));
    const z = hostFront ? zOnFace(hostFront, x, y) + LIFT_MM - back : 0;
    placed.set(piece, moved(local, v3(x, y, z)));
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
