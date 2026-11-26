import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(1414, 1.2);

export default {
  id: "tiny-corner",
  title: "A whole monster drawn tiny in the top-left corner",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 50, 70, 40, 60),
      h.oval("head", 70, 55, 18, 15),
      h.rect("arm", 30, 80, 18, 7),
      h.rect("arm", 92, 80, 18, 7),
      h.rect("leg", 55, 132, 10, 20),
      h.rect("leg", 75, 132, 10, 20),
      h.oval("eye", 64, 53, 4, 4),
      h.oval("eye", 76, 53, 4, 4),
      h.line("pen", [[63, 62], [70, 65], [77, 62]], { wobble: 0.3 }),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, arm: 2, leg: 2, eye: 2 },
    solids: { body: 1, head: 1, arm: 2, leg: 2, eye: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "arm", to: "body", side: "left" },
      { part: "arm", to: "body", side: "right" },
      { part: "leg", to: "body", side: "bottom", count: 2 },
      { part: "eye", to: "head", side: "front", count: 2 },
    ],
    leftToRight: [["arm", "body", "arm"], ["eye", "head", "eye"], ["leg", "leg"]],
    twins: [{ category: "arm", pairs: 1 }, { category: "leg", pairs: 1 }, { category: "eye", pairs: 1 }],
    depth: [{ part: "eye", side: "front" }],
    drawnAs: { body: "rect", head: "oval", arm: "rect", leg: "rect", eye: "oval" },
    art: [{ on: "head", strokes: 1 }],
    note: "Same monster as a normal-sized one, only drawn about a fifth the size; the body still sets the height, so it builds the same.",
  },
} satisfies Case;
