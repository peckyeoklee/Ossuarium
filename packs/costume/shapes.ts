import type { Shapes } from "../../core/types";

/**
 * Box priors (w, h, d), relative; the model scales the whole tree to the wearer's height.
 * The engine stacks children on the parent's top face, side by side along x, so the torso garment (the usual root)
 * is wide and everything worn on it is narrow in x and deep in z. Surface areas stay close to the real garment's,
 * because recipe quantities (fabric, felt, dye) come from them.
 */
export const shapes: Shapes = {
  top: { w: 8, h: 6, d: 1.5 },
  outer: { w: 1.5, h: 8, d: 6 },
  bottom: { w: 2, h: 7, d: 5 },
  footwear: { w: 1.5, h: 1.5, d: 3 },
  hair: { w: 1.2, h: 2.5, d: 2.5 },
  headwear: { w: 1.5, h: 3, d: 3 },
  makeup: { w: 0.6, h: 1.5, d: 0.2 },
  accessory: { w: 0.6, h: 1, d: 1 },
  prop: { w: 0.5, h: 9, d: 0.5 },
};
