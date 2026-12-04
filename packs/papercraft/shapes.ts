import type { Shapes } from "../../core/types";

// Box priors (w, h, d) for core's model, in relative units; the model scales the tree to the monster's height.
// Narrow limbs keep a row of children on the body no wider than the body. The printed nets are sized from the
// drawing itself (build.ts); these boxes only size the card estimate and the engine's box model.
export const shapes: Shapes = {
  body: { w: 10, h: 12, d: 6 },
  head: { w: 6, h: 5, d: 5 },
  horn: { w: 1.2, h: 2.5, d: 1.2 },
  eye: { w: 1.5, h: 1.5, d: 0.3 },
  arm: { w: 1, h: 4, d: 1 },
  leg: { w: 1.2, h: 4, d: 1.2 },
  wing: { w: 0.4, h: 5, d: 4 },
  tail: { w: 1, h: 1, d: 5 },
};
