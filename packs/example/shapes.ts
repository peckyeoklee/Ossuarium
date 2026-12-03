import type { Shapes } from "../../core/types";

// Relative box sizes (w, h, d). The model scales the whole tree to the target height.
export const shapes: Shapes = {
  base: { w: 10, h: 1, d: 10 },
  post: { w: 1, h: 6, d: 1 },
  body: { w: 6, h: 6, d: 6 },
  roof: { w: 8, h: 2, d: 8 },
  perch: { w: 0.5, h: 0.5, d: 3 },
  hook: { w: 0.5, h: 1.5, d: 0.5 },
};
