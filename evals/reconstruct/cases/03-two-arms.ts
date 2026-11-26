import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(303);

export default {
  id: "two-arms",
  title: "Two arms, one raised and one straight out",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 300, 430, 95, 140),
      h.rect("head", 240, 220, 120, 72),
      h.loop("arm", [[212, 402], [112, 312], [132, 290], [228, 378]]),
      h.rect("arm", 398, 380, 100, 30),
      h.rect("leg", 230, 560, 45, 100),
      h.rect("leg", 325, 560, 45, 100),
      h.dot(275, 250, 8),
      h.dot(325, 250, 8),
      h.line("pen", [[280, 272], [320, 272]]),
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
    twins: [{ category: "leg", pairs: 1 }],
    drawnAs: { body: "oval", head: "rect", arm: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "An arm on each side of the round body; the left one points up and out, the right one straight out.",
  },
} satisfies Case;
