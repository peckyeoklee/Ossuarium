// Primitive geometry and the anchor table (design: .kiro/specs/shapes/design.md). Pure: no state, no DOM.
// Model axes: x to the right, y up, z towards the viewer (front). A solid's center and size are its bounding box;
// every primitive is fitted inside that box.
import type { Anchor, Axis, Primitive, Shape, Solid } from "./types";

export type Vec3 = [number, number, number];
/** 0 = x, 1 = y, 2 = z. */
export type Ix = 0 | 1 | 2;

export interface AnchorFace {
  /** the face normal: the axis it lies along and its sign. */
  axis: Ix;
  sign: 1 | -1;
  /** the two in-plane axes that `at` = [u, v] runs along (-1..1 each). Siblings without `at` line up along u. */
  u: Ix;
  v: Ix;
  /** the face a mirrored copy goes to. */
  opposite: Anchor;
}

/** The anchor table. Copies without mirror lie along z on top and bottom (as before anchors existed), else along u. */
export const ANCHORS: Record<Anchor, AnchorFace> = {
  top: { axis: 1, sign: 1, u: 0, v: 2, opposite: "bottom" },
  bottom: { axis: 1, sign: -1, u: 0, v: 2, opposite: "top" },
  left: { axis: 0, sign: -1, u: 2, v: 1, opposite: "right" },
  right: { axis: 0, sign: 1, u: 2, v: 1, opposite: "left" },
  front: { axis: 2, sign: 1, u: 0, v: 1, opposite: "back" },
  back: { axis: 2, sign: -1, u: 0, v: 1, opposite: "front" },
};

export const PRIMITIVES: readonly Primitive[] = ["box", "cylinder", "cone", "sphere", "wedge", "pyramid", "cutout"];
export const isSideAnchor = (a: Anchor): boolean => ANCHORS[a].axis !== 1;
export const axisIndex = (axis: Axis | undefined): Ix => (axis === "x" ? 0 : axis === "z" ? 2 : 1);

/** The axis a primitive runs along, then the two cross axes in x, y, z order. */
export function frame(axis: Axis | undefined): [Ix, Ix, Ix] {
  const a = axisIndex(axis);
  const [p, q] = ([0, 1, 2] as Ix[]).filter((i) => i !== a) as [Ix, Ix];
  return [a, p, q];
}

/** A cutout outline is usable when it has 3+ points inside 0..1 and encloses some area. */
export function validOutline(outline: readonly (readonly [number, number])[] | undefined): outline is [number, number][] {
  if (!outline || outline.length < 3) return false;
  if (!outline.every(([u, v]) => u >= 0 && u <= 1 && v >= 0 && v <= 1)) return false;
  return Math.abs(shoelace(outline, 1, 1)) > 1e-9;
}

/** Signed polygon area (shoelace) of an outline in 0..1, scaled to w×h. */
export function shoelace(outline: readonly (readonly [number, number])[], w: number, h: number): number {
  let s = 0;
  outline.forEach(([u, v], i) => {
    const [u2, v2] = outline[(i + 1) % outline.length]!;
    s += u * v2 - u2 * v;
  });
  return (s / 2) * w * h;
}

const perimeter = (outline: readonly (readonly [number, number])[], w: number, h: number): number =>
  outline.reduce((sum, [u, v], i) => {
    const [u2, v2] = outline[(i + 1) % outline.length]!;
    return sum + Math.hypot((u2 - u) * w, (v2 - v) * h);
  }, 0);

/** Ramanujan's ellipse perimeter for semi-axes a, b. */
const ellipsePerimeter = (a: number, b: number): number => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));

/** Lateral area of a cone of height L over an ellipse with semi-axes a, b, apex above the centre (a 720-triangle fan). */
function coneLateral(a: number, b: number, L: number): number {
  const n = 720;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const t0 = (2 * Math.PI * i) / n;
    const t1 = (2 * Math.PI * (i + 1)) / n;
    const p0: Vec3 = [a * Math.cos(t0), b * Math.sin(t0), -L];
    const p1: Vec3 = [a * Math.cos(t1), b * Math.sin(t1), -L];
    const c: Vec3 = [p0[1] * p1[2] - p0[2] * p1[1], p0[2] * p1[0] - p0[0] * p1[2], p0[0] * p1[1] - p0[1] * p1[0]];
    sum += Math.hypot(...c) / 2;
  }
  return sum;
}

type Measured = Pick<Solid, "size" | "kind" | "axis" | "outline">;

/** Surface area (mm²) of the primitive inside the solid's bounding box. */
export function primitiveArea(s: Measured): number {
  const [w, h, d] = s.size;
  const boxArea = 2 * (w * h + h * d + w * d);
  const [ai, pi, qi] = frame(s.axis);
  const L = s.size[ai];
  const P = s.size[pi];
  const Q = s.size[qi];
  switch (s.kind ?? "box") {
    case "cylinder":
      return 2 * Math.PI * (P / 2) * (Q / 2) + ellipsePerimeter(P / 2, Q / 2) * L;
    case "cone":
      return Math.PI * (P / 2) * (Q / 2) + coneLateral(P / 2, Q / 2, L);
    case "sphere": {
      // Knud Thomsen's ellipsoid approximation (p = 1.6075, within about 1.1 %).
      const p = 1.6075;
      const [a, b, c] = [w / 2, h / 2, d / 2].map((x) => x ** p) as Vec3;
      return 4 * Math.PI * ((a * b + a * c + b * c) / 3) ** (1 / p);
    }
    case "wedge": // right triangle with legs along the axis (L) and the first cross axis (P), extruded along Q
      return L * P + Q * (L + P + Math.hypot(L, P));
    case "pyramid": // rectangular base P×Q, apex above the centre
      return P * Q + P * Math.hypot(L, Q / 2) + Q * Math.hypot(L, P / 2);
    case "cutout": {
      // A jagged outline can have side walls longer than the box's; the card or cloth is cut from the box's own
      // sheet, so the area is capped at the box's. An invalid outline falls back to the box.
      if (!validOutline(s.outline)) return boxArea;
      return Math.min(boxArea, 2 * Math.abs(shoelace(s.outline, w, h)) + perimeter(s.outline, w, h) * d);
    }
    default:
      return boxArea;
  }
}

/** Volume (mm³) of the primitive inside the solid's bounding box. */
export function primitiveVolume(s: Measured): number {
  const [w, h, d] = s.size;
  const box = w * h * d;
  switch (s.kind ?? "box") {
    case "cylinder":
      return (Math.PI / 4) * box;
    case "cone":
      return (Math.PI / 12) * box;
    case "sphere":
      return (Math.PI / 6) * box;
    case "wedge":
      return box / 2;
    case "pyramid":
      return box / 3;
    case "cutout": // invalid outline: the box
      return validOutline(s.outline) ? Math.min(box, Math.abs(shoelace(s.outline, w, h)) * d) : box;
    default:
      return box;
  }
}

/** Low-poly mesh of a solid's primitive, in mm: vertices and faces (vertex index loops). Cylinder and cone use 12 segments, the sphere 8×6. */
export function primitiveMesh(s: Pick<Solid, "center" | "size" | "kind" | "axis" | "outline">, segments = 12): { vertices: Vec3[]; faces: number[][] } {
  const [ai, pi, qi] = frame(s.axis);
  // local point: along the axis, then the two cross axes, each in -0.5..0.5
  const at = (a: number, p: number, q: number): Vec3 => {
    const out: Vec3 = [0, 0, 0];
    out[ai] = a;
    out[pi] = p;
    out[qi] = q;
    return out;
  };
  const ring = (a: number, n: number): Vec3[] => Array.from({ length: n }, (_, i) => at(a, 0.5 * Math.cos((2 * Math.PI * i) / n), 0.5 * Math.sin((2 * Math.PI * i) / n)));
  const seq = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);
  let local: Vec3[];
  let faces: number[][];
  const kind = s.kind === "cutout" && !validOutline(s.outline) ? "box" : (s.kind ?? "box");
  if (kind === "cylinder" || kind === "cone") {
    const n = segments;
    const base = ring(-0.5, n);
    if (kind === "cylinder") {
      local = [...base, ...ring(0.5, n)];
      faces = [seq(0, n).reverse(), seq(n, n), ...seq(0, n).map((i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i])];
    } else {
      local = [...base, at(0.5, 0, 0)];
      faces = [seq(0, n).reverse(), ...seq(0, n).map((i) => [i, (i + 1) % n, n])];
    }
  } else if (kind === "sphere") {
    const lon = 8;
    const lat = 6;
    local = [[0, 0.5, 0], [0, -0.5, 0]];
    for (let j = 1; j < lat; j++) {
      const phi = (Math.PI * j) / lat;
      for (let i = 0; i < lon; i++) {
        const th = (2 * Math.PI * i) / lon;
        local.push([0.5 * Math.sin(phi) * Math.cos(th), 0.5 * Math.cos(phi), 0.5 * Math.sin(phi) * Math.sin(th)]);
      }
    }
    const v = (j: number, i: number) => 2 + (j - 1) * lon + (i % lon);
    faces = [];
    for (let i = 0; i < lon; i++) {
      faces.push([0, v(1, i + 1), v(1, i)]);
      faces.push([1, v(lat - 1, i), v(lat - 1, i + 1)]);
      for (let j = 1; j < lat - 1; j++) faces.push([v(j, i), v(j, i + 1), v(j + 1, i + 1), v(j + 1, i)]);
    }
  } else if (kind === "wedge") {
    local = [at(-0.5, -0.5, -0.5), at(-0.5, 0.5, -0.5), at(0.5, -0.5, -0.5), at(-0.5, -0.5, 0.5), at(-0.5, 0.5, 0.5), at(0.5, -0.5, 0.5)];
    faces = [[0, 2, 1], [3, 4, 5], [0, 1, 4, 3], [0, 3, 5, 2], [1, 2, 5, 4]];
  } else if (kind === "pyramid") {
    local = [at(-0.5, -0.5, -0.5), at(-0.5, 0.5, -0.5), at(-0.5, 0.5, 0.5), at(-0.5, -0.5, 0.5), at(0.5, 0, 0)];
    faces = [[3, 2, 1, 0], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]];
  } else if (kind === "cutout") {
    // outline (u, v) in 0..1 of w×h: u to the right, v down from the top edge (picture convention); extruded along z by d
    const o = s.outline!;
    const n = o.length;
    local = [...o.map(([u, v]): Vec3 => [u - 0.5, 0.5 - v, 0.5]), ...o.map(([u, v]): Vec3 => [u - 0.5, 0.5 - v, -0.5])];
    faces = [seq(0, n), seq(n, n).reverse(), ...seq(0, n).map((i) => [i, n + i, n + ((i + 1) % n), (i + 1) % n])];
  } else {
    local = [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec3 => [(i & 1 ? 0.5 : -0.5), (i & 2 ? 0.5 : -0.5), (i & 4 ? 0.5 : -0.5)]);
    faces = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  }
  const vertices = local.map((p) => p.map((x, i) => s.center[i]! + x * s.size[i]!) as Vec3);
  return { vertices, faces };
}

/** Where a child's group goes along one in-plane axis of its parent's face: `at` over the face, clamped so the
 *  group stays within the face when it fits, and keeps covering the face when it is larger. */
export function placeAt(at: number, faceHalf: number, childHalf: number): number {
  const room = Math.abs(faceHalf - childHalf);
  return Math.max(-room, Math.min(room, at * faceHalf));
}

/** How a part's copies line up on its anchor face: the face, whether they mirror, the axis, how many per face, and the group's extent. */
export function copyLayout(sh: Pick<Shape, "w" | "h" | "d" | "anchor" | "mirror">, copies: number) {
  const anchor = sh.anchor ?? "top";
  const mirror = !!sh.mirror && isSideAnchor(anchor) && copies > 1;
  const along: Ix = isSideAnchor(anchor) ? ANCHORS[anchor].u : 2;
  const perFace = mirror ? Math.ceil(copies / 2) : copies;
  const size: Vec3 = [sh.w, sh.h, sh.d];
  const group: Vec3 = [...size];
  group[along] *= perFace;
  return { anchor, face: ANCHORS[anchor], mirror, along, perFace, size, group };
}

/** The primitive fields a Solid copies from its shape (absent fields stay absent, so a plain box is unchanged).
 *  `flipU` mirrors a cutout's outline left to right, for a copy reflected across x (the right wing of a left one). */
export const primitiveOf = (sh: Shape, flipU = false): Pick<Solid, "kind" | "axis" | "outline"> => ({
  ...(sh.kind ? { kind: sh.kind } : {}),
  ...(sh.axis ? { axis: sh.axis } : {}),
  ...(sh.outline ? { outline: flipU ? sh.outline.map(([u, v]): [number, number] => [1 - u, v]) : sh.outline } : {}),
});

/** The bounding box of some solids (the region a part's children attach to). */
export function boundsOf(solids: readonly Pick<Solid, "center" | "size">[]): { c: Vec3; s: Vec3 } {
  const lo = [0, 1, 2].map((i) => Math.min(...solids.map((s) => s.center[i]! - s.size[i]! / 2)));
  const hi = [0, 1, 2].map((i) => Math.max(...solids.map((s) => s.center[i]! + s.size[i]! / 2)));
  return { c: lo.map((v, i) => (v + hi[i]!) / 2) as Vec3, s: lo.map((v, i) => hi[i]! - v) as Vec3 };
}

/** The face a child goes on: its anchor, unless that is the parent's face glued to the grandparent (`glued`), in
 *  which case the opposite face (a cuff on a cape hung on the back goes on the cape's outside). */
export const faceFor = (anchor: Anchor, glued: Anchor | null): Anchor => (anchor === glued ? ANCHORS[anchor].opposite : anchor);
