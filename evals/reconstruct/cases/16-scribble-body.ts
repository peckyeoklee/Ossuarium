import { hand, lift, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1616);

export default {
  id: "scribble-body",
  title: "Body coloured in with a back-and-forth scribble",
  drawing: {
    ...PAPER,
    strokes: [
      ...lift(h.oval("body", 300, 440, 110, 150), 0.6),
      h.scribble("body", 300, 440, 100, 140, 22),
      h.oval("head", 300, 235, 70, 60),
      h.rect("arm", 140, 380, 52, 28),
      h.rect("arm", 408, 380, 52, 28),
      h.rect("leg", 230, 585, 40, 90),
      h.rect("leg", 330, 585, 40, 90),
      h.dot(275, 228, 8),
      h.dot(325, 228, 8),
      h.line("pen", [[278, 258], [300, 268], [322, 258]]),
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
    art: [{ on: "head", strokes: 3 }],
    note: "The body's outline is drawn in two goes and the scribble is colouring, not a new shape: the body is the oval it fills.",
  },
} satisfies Case;
