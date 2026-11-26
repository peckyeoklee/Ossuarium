import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

// The drawing in docs/demo/screens/draw-own.png, redrawn by hand: same shapes and places.
const h = hand(101, 2.5);

export default {
  id: "own-drawing",
  title: "The real failing drawing (draw-own.png)",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 220, 330, 160, 300),
      h.oval("head", 300, 240, 90, 70),
      h.loop("horn", [[230, 190], [270, 175], [225, 100]]),
      h.loop("horn", [[330, 175], [370, 190], [375, 100]]),
      h.rect("arm", 60, 400, 155, 42),
      h.rect("leg", 235, 640, 50, 90),
      h.rect("leg", 315, 640, 50, 90),
      h.dot(270, 230, 10),
      h.dot(330, 230, 10),
      h.line("pen", [[265, 275], [300, 290], [335, 275]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, horn: 2, arm: 1, leg: 2 },
    solids: { body: 1, head: 1, horn: 2, arm: 1, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "horn", to: "head", side: "top", count: 2 },
      { part: "arm", to: "body", side: "left" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["arm", "body"], ["horn", "head", "horn"], ["leg", "leg"]],
    twins: [{ category: "horn", pairs: 1 }, { category: "leg", pairs: 1 }],
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Round head on a tall box body, two triangle horns on top, a smile and two eyes on the head's front, one arm on the left, two legs under the body.",
  },
} satisfies Case;
