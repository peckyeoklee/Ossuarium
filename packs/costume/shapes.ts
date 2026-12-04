import type { Shapes } from "../../core/types";

/**
 * Shape priors, relative; the model scales the whole figure (feet to the top of the hat) to the wearer's height.
 * The torso garment (the usual root) is the middle: hair and hats go on top, bottoms hang below with the shoes under
 * them, capes hang on the back, face paint and accessories go on the front, props are held at the right side.
 * Recipe quantities (fabric, felt, dye) come from each primitive's real surface area.
 * A brimmed hat is two parts: a brim the pack adds (hats.ts), a thin disc on the head, and the crown on top of it
 * (headwear, read from the picture). The prior is the pointed witch crown; the pack's `realise` turns a top hat or
 * a wide-brimmed hat into a cylinder crown.
 */
export const shapes: Shapes = {
  top: { w: 5, h: 6, d: 2.5 },
  // a cape or cloak: a flat cut-out on the back, as wide as the shoulders, with a ragged hem
  outer: {
    w: 5.5,
    h: 6,
    d: 0.3,
    kind: "cutout",
    anchor: "back",
    outline: [[0.1, 0], [0.9, 0], [1, 0.88], [0.9, 1], [0.78, 0.9], [0.64, 1], [0.5, 0.9], [0.36, 1], [0.22, 0.9], [0.1, 1], [0, 0.88]],
  },
  bottom: { w: 4.5, h: 7, d: 3, kind: "cylinder", anchor: "bottom" },
  footwear: { w: 3, h: 1.5, d: 3, anchor: "bottom" },
  hair: { w: 2.6, h: 2.5, d: 2.6, kind: "sphere" },
  // a pointed crown
  headwear: { w: 3.2, h: 3.5, d: 3.2, kind: "cone" },
  // the brim: a thin disc on the head, wider than it; the crown sits on it
  brim: { w: 5.6, h: 0.25, d: 5.6, kind: "cylinder" },
  makeup: { w: 1.2, h: 1.2, d: 0.1, anchor: "front", at: [0, 1] },
  accessory: { w: 0.6, h: 1, d: 0.4, anchor: "front" },
  // a wand, broom or staff: a thin upright rod held at the side
  prop: { w: 0.3, h: 9, d: 0.3, kind: "cylinder", anchor: "right" },
};
