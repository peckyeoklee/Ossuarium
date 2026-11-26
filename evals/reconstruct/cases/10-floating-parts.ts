import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1010);

export default {
  id: "floating-parts",
  title: "An arm and a horn drawn far from the monster",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 220, 340, 160, 240),
      h.oval("head", 300, 280, 75, 60),
      h.rect("arm", 480, 300, 90, 30),
      h.loop("horn", [[350, 120], [380, 125], [372, 60]]),
      h.rect("leg", 226, 582, 42, 90),
      h.rect("leg", 332, 582, 42, 90),
      h.dot(275, 272, 8),
      h.dot(325, 272, 8),
      h.line("pen", [[280, 305], [300, 313], [320, 305]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, arm: 1, horn: 1, leg: 2 },
    solids: { body: 1, head: 1, arm: 1, horn: 1, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "arm", to: "body", side: "right" },
      { part: "horn", to: "head", side: "top" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["body", "arm"], ["head", "horn"], ["leg", "leg"]],
    twins: [{ category: "leg", pairs: 1 }],
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "The arm floats 100 px right of the body and the horn 95 px above the head; both get glued where they point.",
  },
} satisfies Case;
