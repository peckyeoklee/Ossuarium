import type { Shapes } from "../../core/types";

// Shape priors for core's model, in relative units; the model scales the tree to the monster's height. The printed
// nets are sized from the drawing itself (build.ts); these shapes size the card estimate and the engine's model.
// Heads and horns go on top, eyes on the front, legs underneath, arms and wings on the sides (two drawn wings or
// arms alternate left and right with `mirror`), the tail on the back.
// shortcut: a Solid has no direction, so a cone always points along +axis; the tail is an upright cone on the back.
export const shapes: Shapes = {
  body: { w: 10, h: 12, d: 6, kind: "cylinder" },
  head: { w: 6, h: 5, d: 5, kind: "sphere" },
  horn: { w: 1.2, h: 2.5, d: 1.2, kind: "cone" },
  eye: { w: 1.5, h: 1.5, d: 0.3, kind: "cylinder", axis: "z", anchor: "front" },
  arm: { w: 1, h: 4, d: 1, kind: "cylinder", anchor: "left", mirror: true },
  leg: { w: 1.2, h: 4, d: 1.2, kind: "cylinder", anchor: "bottom" },
  // a bat wing drawn as the left one (it joins the body along its right edge); the right one is its mirror image
  wing: {
    w: 5,
    h: 4,
    d: 0.3,
    kind: "cutout",
    anchor: "left",
    mirror: true,
    at: [0, 0.6],
    outline: [[1, 0.1], [0.55, 0], [0, 0.12], [0.12, 0.6], [0.3, 0.48], [0.45, 0.85], [0.62, 0.62], [0.78, 1], [1, 0.75]],
  },
  tail: { w: 1.5, h: 4, d: 1.5, kind: "cone", anchor: "back", at: [0, -1] },
};
