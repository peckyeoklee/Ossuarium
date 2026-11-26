import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(505, 3);

export default {
  id: "tiny-horns",
  title: "Tiny horns on a round head",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 300, 470, 110, 150),
      h.oval("head", 300, 250, 80, 75),
      h.loop("horn", [[255, 190], [275, 183], [258, 160]], { wobble: 1 }),
      h.loop("horn", [[325, 183], [345, 190], [342, 160]], { wobble: 1 }),
      h.rect("leg", 220, 612, 45, 70),
      h.rect("leg", 335, 612, 45, 70),
      h.dot(272, 245, 9),
      h.dot(328, 245, 9),
      h.line("pen", [[270, 280], [300, 296], [330, 280]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, horn: 2, leg: 2 },
    solids: { body: 1, head: 1, horn: 2, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "horn", to: "head", side: "top", count: 2 },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["horn", "head", "horn"], ["leg", "leg"]],
    twins: [{ category: "horn", pairs: 1 }, { category: "leg", pairs: 1 }],
    drawnAs: { body: "oval", head: "oval", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Horns about 20 px wide sit on top of the round head, one each side of its middle.",
  },
} satisfies Case;
