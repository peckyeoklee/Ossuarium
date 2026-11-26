import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(909);

export default {
  id: "tail-behind",
  title: "Tail drawn behind the body, poking out to the right",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 290, 450, 105, 150),
      h.oval("head", 290, 245, 70, 58),
      h.loop("tail", [[330, 520], [420, 540], [500, 500], [540, 430], [520, 420], [485, 480], [415, 505], [340, 490]]),
      h.rect("leg", 222, 590, 40, 80),
      h.rect("leg", 322, 590, 40, 80),
      h.dot(265, 238, 8),
      h.dot(315, 238, 8),
      h.line("pen", [[268, 268], [290, 278], [312, 268]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, tail: 1, leg: 2 },
    solids: { body: 1, head: 1, tail: 1, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "tail", to: "body", side: "back" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["body", "tail"], ["leg", "leg"]],
    twins: [{ category: "leg", pairs: 1 }],
    depth: [{ part: "tail", side: "back" }],
    drawnAs: { body: "oval", head: "oval", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "The body hides the tail's root, so the tail glues to the body's back and curls out past its right side.",
  },
} satisfies Case;
