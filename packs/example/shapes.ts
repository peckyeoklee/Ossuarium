import type { Shapes } from "../../core/types";

// Relative shape priors: a bounding box (w, h, d), the primitive inside it, and where it attaches to its parent
// (default: on top, centred). The model scales the whole tree to the target height.
export const shapes: Shapes = {
  base: { w: 10, h: 1, d: 10 },
  // corner posts stand at the back right corner of the base, clear of the body
  post: { w: 1, h: 6, d: 1, kind: "cylinder", at: [0.85, -0.85] },
  pole: { w: 1, h: 6, d: 1, kind: "cylinder" },
  body: { w: 6, h: 6, d: 6 },
  roof: { w: 8, h: 3, d: 8, kind: "pyramid" },
  // a dowel sticking out of the front of the body, below its middle
  perch: { w: 0.5, h: 0.5, d: 3, kind: "cylinder", axis: "z", anchor: "front", at: [0, -0.5] },
  hook: { w: 0.5, h: 1.5, d: 0.5 },
};
