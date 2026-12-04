// Hand-placed solids (mm, y up) for the "Primitives" section of the UI preview. Preview only; the manuals use
// real engine output from ui/fixtures.ts.
import type { Axis, Primitive, Solid } from "../../core/types";

/** A ghost silhouette in 0..1 of w × h, origin top-left, v down (as in a picture). */
export const GHOST: [number, number][] = [
  [0.5, 0], [0.72, 0.05], [0.88, 0.2], [0.96, 0.42], [1, 1], [0.84, 0.88], [0.67, 1], [0.5, 0.88], [0.33, 1], [0.16, 0.88], [0, 1],
  [0.04, 0.42], [0.12, 0.2], [0.28, 0.05],
];
/** A bat wing in 0..1 of w × h: attached along the left edge, scalloped along the bottom. */
export const WING: [number, number][] = [
  [0, 0.15], [0.35, 0], [0.7, 0.05], [1, 0.25], [0.86, 0.6], [0.72, 0.5], [0.58, 0.85], [0.42, 0.62], [0.26, 1], [0, 0.7],
];

const SIZE: Record<Primitive, [number, number, number]> = {
  box: [60, 50, 50],
  cylinder: [56, 70, 56],
  cone: [60, 80, 60],
  sphere: [70, 70, 70],
  wedge: [60, 50, 60],
  pyramid: [60, 64, 60],
  cutout: [70, 80, 10],
};
/** the bounding box for an axis: the long side follows the axis. */
function sized(kind: Primitive, axis: Axis): [number, number, number] {
  const [w, h, d] = SIZE[kind];
  if (axis === "x") return [h, w, d];
  if (axis === "z") return [w, d, h];
  return [w, h, d];
}

export interface PrimitiveCard {
  id: string;
  label: string;
  note: string;
  solids: Solid[];
}

const one = (kind: Primitive, axis: Axis, extra: Partial<Solid> = {}): Solid[] => {
  const size = sized(kind, axis);
  return [{ partId: kind, copy: 0, center: [0, size[1] / 2, 0], size, kind, axis, ...extra }];
};

export const PRIMITIVE_CARDS: PrimitiveCard[] = [
  { id: "box", label: "Box", note: "default", solids: one("box", "y") },
  { id: "sphere", label: "Sphere", note: "8 × 6", solids: one("sphere", "y") },
  { id: "cutout", label: "Cutout", note: "outline × depth", solids: one("cutout", "y", { outline: GHOST }) },
  ...(["y", "x", "z"] as const).flatMap((axis) => [
    { id: `cylinder-${axis}`, label: "Cylinder", note: `axis ${axis}`, solids: one("cylinder", axis) },
    { id: `cone-${axis}`, label: "Cone", note: `axis ${axis}`, solids: one("cone", axis) },
  ]),
  ...(["y", "x", "z"] as const).flatMap((axis) => [
    { id: `wedge-${axis}`, label: "Wedge", note: `axis ${axis}`, solids: one("wedge", axis) },
    { id: `pyramid-${axis}`, label: "Pyramid", note: `axis ${axis}`, solids: one("pyramid", axis) },
  ]),
];

export interface Composite {
  id: string;
  label: string;
  solids: Solid[];
  highlight: string[];
  explode?: [number, number, number];
}

/** Small assemblies: primitives stacked as a pack would, with the explode arrow and the minimum drawn size. */
export const COMPOSITES: Composite[] = [
  {
    id: "pumpkin",
    label: "Pumpkin: sphere and a cylinder stem",
    solids: [
      { partId: "body", copy: 0, center: [0, 60, 0], size: [130, 120, 130], kind: "sphere" },
      { partId: "stem", copy: 0, center: [0, 132, 0], size: [16, 24, 16], kind: "cylinder" },
    ],
    highlight: ["stem"],
    explode: [0, 50, 0],
  },
  {
    id: "hat",
    label: "Witch hat: a cone crown on a cylinder brim",
    solids: [
      { partId: "brim", copy: 0, center: [0, 4, 0], size: [200, 8, 200], kind: "cylinder" },
      { partId: "crown", copy: 0, center: [0, 98, 0], size: [110, 180, 110], kind: "cone" },
    ],
    highlight: ["crown"],
    explode: [0, 60, 0],
  },
  {
    id: "bat",
    label: "Bat: cutout wings on the sides, tiny eyes enlarged",
    solids: [
      { partId: "body", copy: 0, center: [0, 60, 0], size: [70, 120, 60], kind: "cylinder" },
      { partId: "head", copy: 0, center: [0, 150, 0], size: [64, 60, 56], kind: "sphere" },
      { partId: "ear", copy: 0, center: [-16, 195, 0], size: [18, 30, 14], kind: "cone" },
      { partId: "ear", copy: 1, center: [16, 195, 0], size: [18, 30, 14], kind: "cone" },
      { partId: "eye", copy: 0, center: [-11, 156, 26], size: [6, 6, 2], kind: "sphere" },
      { partId: "eye", copy: 1, center: [11, 156, 26], size: [6, 6, 2], kind: "sphere" },
      { partId: "wing", copy: 0, center: [-110, 90, 0], size: [150, 100, 6], kind: "cutout", outline: WING.map(([u, v]) => [1 - u, v]) },
      { partId: "wing", copy: 1, center: [110, 90, 0], size: [150, 100, 6], kind: "cutout", outline: WING },
    ],
    highlight: ["eye"],
  },
  {
    id: "birdhouse",
    label: "Birdhouse: pyramid roof, cylinder perch",
    solids: [
      { partId: "house", copy: 0, center: [0, 60, 0], size: [100, 120, 100] },
      { partId: "roof", copy: 0, center: [0, 150, 0], size: [130, 60, 130], kind: "pyramid" },
      { partId: "perch", copy: 0, center: [0, 40, 70], size: [10, 10, 40], kind: "cylinder", axis: "z" },
    ],
    highlight: ["roof"],
    explode: [0, 50, 0],
  },
];
