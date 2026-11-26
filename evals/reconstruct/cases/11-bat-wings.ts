import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1111);
const left: [number, number][] = [[238, 400], [150, 330], [30, 300], [60, 370], [15, 420], [90, 440], [60, 510], [240, 470]];

export default {
  id: "bat-wings",
  title: "Bat wings spread wide to the paper's edges",
  drawing: {
    ...PAPER,
    strokes: [
      h.oval("body", 300, 430, 65, 110),
      h.oval("head", 300, 270, 55, 48),
      h.loop("wing", left),
      h.loop("wing", left.map(([x, y]): [number, number] => [600 - x, y]).reverse()),
      h.rect("leg", 240, 535, 30, 60),
      h.rect("leg", 330, 535, 30, 60),
      h.dot(282, 262, 7),
      h.dot(318, 262, 7),
      h.line("pen", [[285, 290], [292, 298], [300, 290], [308, 298], [315, 290]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, wing: 2, leg: 2 },
    solids: { body: 1, head: 1, wing: 2, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "wing", to: "body", side: "left" },
      { part: "wing", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["wing", "body", "wing"], ["leg", "leg"]],
    twins: [{ category: "wing", pairs: 1 }, { category: "leg", pairs: 1 }],
    depth: [{ part: "wing", side: "back" }],
    drawnAs: { body: "oval", head: "oval", leg: "rect" },
    art: [{ on: "head", strokes: 3 }],
    note: "Each wing is wider than the body and spans from its side to the paper edge; they mirror each other.",
  },
} satisfies Case;
