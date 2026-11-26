import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1212);

export default {
  id: "side-lizard",
  title: "Side-view lizard with a long tail",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 270, 430, 150, 55),
      h.oval("head", 95, 405, 60, 38),
      h.loop("tail", [[405, 410], [500, 420], [590, 440], [592, 450], [500, 445], [408, 470]]),
      h.rect("leg", 165, 470, 28, 70),
      h.rect("leg", 345, 470, 28, 70),
      h.dot(75, 395, 7),
      h.line("pen", [[40, 420], [80, 425], [110, 418]]),
    ],
  },
  expect: {
    view: "side",
    drawn: { body: 1, head: 1, tail: 1, leg: 2 },
    solids: { body: 1, head: 1, tail: 1, leg: 4 },
    attach: [
      { part: "head", to: "body", side: "left" },
      { part: "tail", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 4 },
    ],
    leftToRight: [["head", "body", "tail"]],
    twins: [{ category: "leg", pairs: 2 }],
    drawnAs: { body: "oval", head: "oval", leg: "rect" },
    art: [{ on: "head", strokes: 2 }],
    note: "Seen from the side: the body runs left to right, the head leads on the left, the tail trails right, and each drawn leg has a twin on the far side.",
  },
} satisfies Case;
