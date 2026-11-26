import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1313);

export default {
  id: "side-dog",
  title: "Side-view dog: four legs drawn as two pairs",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 170, 330, 270, 110),
      h.loop("head", [[420, 250], [525, 255], [530, 340], [425, 345]]),
      h.loop("tail", [[175, 345], [120, 280], [100, 265], [110, 255], [135, 272], [190, 335]]),
      h.rect("leg", 180, 435, 28, 105),
      h.rect("leg", 202, 432, 26, 96),
      h.rect("leg", 392, 435, 28, 105),
      h.rect("leg", 414, 432, 26, 96),
      h.dot(495, 285, 7),
      h.dot(522, 318, 5),
      h.line("pen", [[480, 328], [500, 334], [518, 330]]),
    ],
  },
  expect: {
    view: "side",
    drawn: { body: 1, head: 1, tail: 1, leg: 4 },
    solids: { body: 1, head: 1, tail: 1, leg: 4 },
    attach: [
      { part: "head", to: "body", side: "right" },
      { part: "tail", to: "body", side: "left" },
      { part: "leg", to: "body", side: "bottom", count: 4 },
    ],
    leftToRight: [["tail", "body", "head"]],
    twins: [{ category: "leg", pairs: 2 }],
    drawnAs: { body: "rect", head: "rect", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Seen from the side: a hind pair and a front pair of legs, each pair one near leg and one far leg across the body's depth.",
  },
} satisfies Case;
