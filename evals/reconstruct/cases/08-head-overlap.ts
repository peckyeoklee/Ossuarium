import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(808);

export default {
  id: "head-overlap",
  title: "Head drawn overlapping the top of the body",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 215, 300, 170, 280),
      h.oval("head", 300, 290, 85, 70),
      h.rect("leg", 228, 582, 42, 90),
      h.rect("leg", 330, 582, 42, 90),
      h.dot(272, 280, 9),
      h.dot(328, 280, 9),
      h.line("pen", [[275, 318], [300, 330], [325, 318]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, leg: 2 },
    solids: { body: 1, head: 1, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["leg", "leg"]],
    twins: [{ category: "leg", pairs: 1 }],
    drawnAs: { body: "rect", head: "oval", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "The head's lower half covers the body's top; a modeller sits the head on top of the body, centred over it.",
  },
} satisfies Case;
