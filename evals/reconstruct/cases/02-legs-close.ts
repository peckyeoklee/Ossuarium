import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(202);

export default {
  id: "legs-close",
  title: "Front-view humanoid, two legs drawn close together",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 225, 320, 150, 250),
      h.oval("head", 300, 255, 75, 62),
      h.rect("arm", 150, 350, 72, 30),
      h.rect("arm", 378, 350, 72, 30),
      h.rect("leg", 245, 572, 45, 120),
      h.rect("leg", 308, 572, 45, 120),
      h.dot(272, 245, 8),
      h.dot(328, 245, 8),
      h.line("pen", [[275, 280], [300, 292], [325, 280]]),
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
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Two legs about 18 px apart are still two legs, each under its own half of the body.",
  },
} satisfies Case;
