import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(404);

export default {
  id: "one-arm",
  title: "One arm only, waving on the right",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 230, 330, 140, 240),
      h.oval("head", 300, 270, 70, 60),
      h.loop("arm", [[372, 360], [470, 270], [488, 290], [374, 392]]),
      h.rect("leg", 235, 572, 40, 110),
      h.rect("leg", 325, 572, 40, 110),
      h.dot(275, 262, 8),
      h.dot(325, 262, 8),
      h.line("pen", [[280, 292], [300, 300], [320, 292]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, arm: 1, leg: 2 },
    solids: { body: 1, head: 1, arm: 1, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "arm", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["body", "arm"], ["leg", "leg"]],
    twins: [{ category: "leg", pairs: 1 }],
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "A single arm stays on the right shoulder; nothing appears on the left.",
  },
} satisfies Case;
