import { hand, lift, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1515, 6);

export default {
  id: "huge",
  title: "A huge monster filling the whole paper",
  drawing: {
    ...PAPER,
    strokes: [
      ...lift(h.rect("body", 130, 250, 340, 440)),
      ...lift(h.oval("head", 300, 140, 130, 105), 0.3),
      h.loop("horn", [[200, 70], [240, 50], [190, 8]]),
      h.loop("horn", [[360, 50], [400, 70], [410, 8]]),
      h.rect("arm", 15, 300, 112, 60),
      h.rect("arm", 473, 300, 112, 60),
      h.rect("leg", 170, 692, 90, 100),
      h.rect("leg", 340, 692, 90, 100),
      h.dot(250, 130, 15),
      h.dot(350, 130, 15),
      h.line("pen", [[240, 185], [300, 210], [360, 185]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, horn: 2, arm: 2, leg: 2 },
    solids: { body: 1, head: 1, horn: 2, arm: 2, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "horn", to: "head", side: "top", count: 2 },
      { part: "arm", to: "body", side: "left" },
      { part: "arm", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["arm", "body", "arm"], ["horn", "head", "horn"], ["leg", "leg"]],
    twins: [{ category: "horn", pairs: 1 }, { category: "arm", pairs: 1 }, { category: "leg", pairs: 1 }],
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Every part runs to the paper's edge and the body and head are each drawn in two goes; the body still sets the height, so it builds like a normal-sized monster.",
  },
} satisfies Case;
