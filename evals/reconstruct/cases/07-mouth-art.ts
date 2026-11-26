import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(707);

export default {
  id: "mouth-art",
  title: "Pen face: brows, toothy grin, tongue over the chin",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 300, 500, 100, 140),
      h.oval("head", 300, 280, 100, 80),
      h.rect("arm", 140, 450, 62, 28),
      h.rect("arm", 398, 450, 62, 28),
      h.rect("leg", 228, 630, 40, 80),
      h.rect("leg", 332, 630, 40, 80),
      h.dot(265, 258, 9),
      h.dot(335, 260, 9),
      h.line("pen", [[245, 238], [262, 230], [282, 236]]),
      h.line("pen", [[318, 236], [338, 229], [355, 238]]),
      h.line("pen", [[222, 298], [260, 322], [300, 330], [340, 322], [378, 296], [340, 306], [300, 310], [260, 306], [222, 298]]),
      h.line("pen", [[262, 307], [270, 318], [280, 309], [290, 320], [300, 311], [310, 320], [320, 309], [330, 318], [338, 307]]),
      h.line("pen", [[288, 326], [284, 352], [300, 374], [316, 352], [312, 326]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, arm: 2, leg: 2 },
    solids: { body: 1, head: 1, arm: 2, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "arm", to: "body", side: "left" },
      { part: "arm", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["arm", "body", "arm"], ["leg", "leg"]],
    twins: [{ category: "arm", pairs: 1 }, { category: "leg", pairs: 1 }],
    drawnAs: { body: "oval", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 7 }],
    note: "All seven pen strokes are the face: they belong on the head's front, the tongue hanging over its chin.",
  },
} satisfies Case;
