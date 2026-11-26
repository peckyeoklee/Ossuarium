import { v3, vec, type Vec2, type Vec3 } from "../geometry";
import type { NetSpec, SolidFace } from "../types";
import { FRONT_HEX_SIDE, hexagon } from "./shapes";

type Axis = (p: Vec2, along: number) => Vec3;

const alongZ: Axis = (p, a) => v3(p.x, p.y, a);
const upright: Axis = (p, a) => v3(p.x, a, -p.y);
const sideways: Axis = (p, a) => v3(-a, p.x, -p.y);

const rect = (w: number, h: number): Vec2[] => [vec(-w / 2, -h / 2), vec(w / 2, -h / 2), vec(w / 2, h / 2), vec(-w / 2, h / 2)];
const triangle = (base: number, height: number): Vec2[] => [vec(-base / 2, -height / 2), vec(base / 2, -height / 2), vec(0, height / 2)];

const withFront = (faces: SolidFace[], i: number): SolidFace[] => faces.map((f, k) => (k === i ? { ...f, front: true } : f));

const NEAR_CAP = 0;
const wall = (side: number) => 2 + side;

function prism(section: Vec2[], length: number, axis: Axis): SolidFace[] {
  const near = section.map((p) => axis(p, length / 2));
  const far = section.map((p) => axis(p, -length / 2));
  const walls = section.map((_, i): SolidFace => {
    const j = (i + 1) % section.length;
    return { poly: [far[i]!, far[j]!, near[j]!, near[i]!] };
  });
  return [{ poly: near }, { poly: [...far].reverse() }, ...walls];
}

function pyramid(base: number, height: number): SolidFace[] {
  const r = base / 2;
  const y = -height / 2;
  const corners = [v3(-r, y, r), v3(r, y, r), v3(r, y, -r), v3(-r, y, -r)];
  const apex = v3(0, height / 2, 0);
  const sides = corners.map((c, i): SolidFace => ({ poly: [c, corners[(i + 1) % 4]!, apex] }));
  return withFront([...sides, { poly: [...corners].reverse() }], 0);
}

function card(outline: Vec2[], drawn: { w: number; h: number }): SolidFace[] {
  const flat = outline.map((p) => v3(p.x - drawn.w / 2, drawn.h / 2 - p.y, 0));
  return [{ poly: [...flat].reverse(), front: true }, { poly: flat }];
}

export function solidOf(spec: NetSpec, drawn: { w: number; h: number }): SolidFace[] {
  switch (spec.shape) {
    case "box":
      return withFront(prism(rect(spec.w, spec.h), spec.d, alongZ), NEAR_CAP);
    case "pyramid":
      return pyramid(spec.base, spec.height);
    case "triprism":
      return withFront(prism(triangle(spec.base, spec.height), spec.length, alongZ), NEAR_CAP);
    case "hexprism":
      return withFront(prism(hexagon(spec.width, spec.depth), spec.length, spec.lying ? sideways : upright), wall(FRONT_HEX_SIDE));
    case "cutout":
      return card(spec.outline, drawn);
  }
}
