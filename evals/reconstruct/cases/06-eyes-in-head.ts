import { hand, PAPER } from "../sketch";
import type { Case } from "../types";

const h = hand(606);

export default {
  id: "eyes-in-head",
  title: "Eye-crayon eyes drawn inside the head",
  drawing: {
    ...PAPER,
    strokes: [
      h.rect("body", 220, 350, 160, 260),
      h.oval("head", 300, 260, 95, 85),
      h.oval("eye", 255, 250, 17, 19),
      h.oval("eye", 345, 250, 17, 19),
      h.rect("leg", 225, 612, 42, 80),
      h.rect("leg", 333, 612, 42, 80),
      h.dot(255, 252, 6),
      h.dot(345, 252, 6),
      h.line("pen", [[270, 300], [300, 312], [330, 300]]),
    ],
  },
  expect: {
    view: "front",
    drawn: { body: 1, head: 1, eye: 2, leg: 2 },
    solids: { body: 1, head: 1, eye: 2, leg: 2 },
    attach: [
      { part: "head", to: "body", side: "top" },
      { part: "eye", to: "head", side: "front", count: 2 },
      { part: "leg", to: "body", side: "bottom", count: 2 },
    ],
    leftToRight: [["eye", "head", "eye"], ["leg", "leg"]],
    twins: [{ category: "eye", pairs: 1 }, { category: "leg", pairs: 1 }],
    depth: [{ part: "eye", side: "front" }],
    drawnAs: { body: "rect", head: "oval", eye: "oval", leg: "rect" },
    art: [
      { on: "eye", strokes: 2 },
      { on: "head", strokes: 1 },
    ],
    note: "Two eyes stuck on the head's front face, each with its pupil; the smile stays on the head.",
  },
} satisfies Case;
