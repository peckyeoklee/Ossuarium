import type { Shapes } from "../../core/types";

// Shape priors for core's model, in relative units; the model scales the tree to the decoration's height. A drawn
// part carries its own shape, read from the drawing (reading.ts, coreShapeOf), so these priors size only parts
// typed in by hand. Heads, stems, horns and ears go on top, eyes and mouths on the front, legs underneath, arms
// and wings on the sides (two of them alternate left and right with `mirror`), the tail on the back.
// shortcut: a Solid has no direction, so a cone always points along +axis; the tail is an upright cone on the back.
export const shapes: Shapes = {
  body: { w: 10, h: 12, d: 6, kind: "cylinder" },
  head: { w: 6, h: 5, d: 5, kind: "sphere" },
  stem: { w: 1, h: 2, d: 1, kind: "cylinder" },
  horn: { w: 1.2, h: 2.5, d: 1.2, kind: "cone" },
  ear: { w: 1.5, h: 2, d: 1.5, kind: "pyramid" },
  eye: { w: 1.5, h: 1.5, d: 0.3, kind: "cylinder", axis: "z", anchor: "front" },
  mouth: { w: 4, h: 1.5, d: 0.3, kind: "cutout", anchor: "front", outline: [[0, 0], [1, 0], [0.8, 1], [0.2, 1]] },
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
