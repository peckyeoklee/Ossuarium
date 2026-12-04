import { v3, vec, type Vec2, type Vec3 } from "../geometry";
import type { NetSpec, SolidFace } from "../types";
import { FRONT_HEX_SIDE, hexagon, stripOfHexSide } from "./shapes";

type Axis = (p: Vec2, along: number) => Vec3;

const alongZ: Axis = (p, a) => v3(p.x, p.y, a);
const upright: Axis = (p, a) => v3(p.x, a, -p.y);
const sideways: Axis = (p, a) => v3(-a, p.x, -p.y);

const rect = (w: number, h: number): Vec2[] => [vec(-w / 2, -h / 2), vec(w / 2, -h / 2), vec(w / 2, h / 2), vec(-w / 2, h / 2)];
const triangle = (base: number, height: number): Vec2[] => [vec(-base / 2, -height / 2), vec(base / 2, -height / 2), vec(0, height / 2)];

const withFront = (faces: SolidFace[], id: string): SolidFace[] => faces.map((f) => (f.id === id ? { ...f, front: true } : f));

const BOX_WALLS = ["bottom", "right", "top", "left"];
const TRIPRISM_WALLS = ["base", "right", "left"];
const PYRAMID_SIDES = ["front", "right", "back", "left"];

/** A prism's faces with the net's face ids: the two caps, then one wall per side of the section. */
function prism(section: Vec2[], length: number, axis: Axis, ids: { near: string; far: string; wall: (i: number) => string }): SolidFace[] {
  const near = section.map((p) => axis(p, length / 2));
  const far = section.map((p) => axis(p, -length / 2));
  const walls = section.map((_, i): SolidFace => {
    const j = (i + 1) % section.length;
    return { id: ids.wall(i), poly: [far[i]!, far[j]!, near[j]!, near[i]!] };
  });
  return [{ id: ids.near, poly: near }, { id: ids.far, poly: [...far].reverse() }, ...walls];
}

function pyramid(base: number, height: number): SolidFace[] {
  const r = base / 2;
  const y = -height / 2;
  const corners = [v3(-r, y, r), v3(r, y, r), v3(r, y, -r), v3(-r, y, -r)];
  const apex = v3(0, height / 2, 0);
  const sides = corners.map((c, i): SolidFace => ({ id: PYRAMID_SIDES[i]!, poly: [c, corners[(i + 1) % 4]!, apex] }));
  return withFront([...sides, { id: "base", poly: [...corners].reverse() }], "front");
}

function card(outline: Vec2[], drawn: { w: number; h: number }): SolidFace[] {
  const flat = outline.map((p) => v3(p.x - drawn.w / 2, drawn.h / 2 - p.y, 0));
  return [{ id: "front", poly: [...flat].reverse(), front: true }, { id: "back", poly: flat }];
}

const hexWall = (i: number) => `side-${stripOfHexSide(i) + 1}`;

/**
 * The folded solid a net makes, centred on the origin, with each face carrying the id of its net face.
 * A hexagon prism stands upright, or lies along x when `lying`; `facing` turns it to face the viewer.
 */
export function solidOf(spec: NetSpec, drawn: { w: number; h: number }): SolidFace[] {
  switch (spec.shape) {
    case "box":
      return withFront(prism(rect(spec.w, spec.h), spec.d, alongZ, { near: "front", far: "back", wall: (i) => BOX_WALLS[i]! }), "front");
    case "pyramid":
      return pyramid(spec.base, spec.height);
    case "triprism":
      return withFront(prism(triangle(spec.base, spec.height), spec.length, alongZ, { near: "front", far: "rear", wall: (i) => TRIPRISM_WALLS[i]! }), "front");
    case "hexprism": {
      const ids = { near: "top", far: "bottom", wall: hexWall };
      const section = hexagon(spec.width, spec.depth);
      if (spec.facing) return withFront(prism(section, spec.length, alongZ, ids), "top");
      return withFront(prism(section, spec.length, spec.lying ? sideways : upright, ids), hexWall(FRONT_HEX_SIDE));
    }
    case "cutout":
      return card(spec.outline, drawn);
  }
}
