import type { Skill } from "../../../core/types";
import type { Drawing } from "../types";
import { box, closed, ellipse, open } from "./draw";

export interface SeededDrawing {
  id: string;
  title: string;
  drawing: Drawing;
  /** the age band and height the sample opens with */
  skill: Skill;
  heightMm: number;
}

const CANVAS = { width: 600, height: 800 };
const mirrorX = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [CANVAS.width - x, y]);

// A bat wing drawn on the left, from the shoulder out to the tip, then back along a scalloped edge.
const LEFT_WING: [number, number][] = [
  [238, 395],
  [170, 345],
  [47, 361],
  [80, 445],
  [112, 420],
  [140, 488],
  [172, 452],
  [205, 505],
  [238, 470],
];

const bat: Drawing = {
  ...CANVAS,
  strokes: [
    ellipse("body", 300, 440, 62, 88),
    closed("ear", [
      [252, 372],
      [290, 358],
      [250, 290],
    ]),
    closed("ear", [
      [310, 358],
      [348, 372],
      [350, 290],
    ]),
    ellipse("eye", 276, 405, 13, 15),
    ellipse("eye", 323, 406, 12, 15),
    ellipse("pen", 277, 408, 4, 4, 8),
    ellipse("pen", 323, 408, 4, 4, 8),
    open("pen", [
      [282, 455],
      [288, 470],
      [294, 456],
      [306, 456],
      [312, 470],
      [318, 455],
    ]),
    closed("wing", LEFT_WING),
    // drawn by hand, the right wing is never an exact mirror of the left
    closed("wing", mirrorX(LEFT_WING.map(([x, y], i) => [x + (i % 3 === 1 ? 3 : 0), y + (i % 2 === 0 ? 2 : -2)] as [number, number])).reverse()),
  ],
};

const jackOLantern: Drawing = {
  ...CANVAS,
  strokes: [
    ellipse("body", 300, 480, 160, 126, 40),
    closed("stem", [
      [284, 362],
      [314, 362],
      [320, 300],
      [292, 296],
    ]),
    closed("eye", [
      [212, 465],
      [272, 465],
      [244, 408],
    ]),
    closed("eye", [
      [328, 465],
      [388, 465],
      [356, 408],
    ]),
    closed("mouth", [
      [200, 512],
      [236, 548],
      [262, 512],
      [300, 556],
      [338, 512],
      [364, 548],
      [400, 512],
      [382, 562],
      [340, 584],
      [300, 590],
      [260, 584],
      [218, 562],
    ]),
    open("pen", [
      [240, 362],
      [214, 420],
      [206, 480],
      [214, 545],
      [240, 600],
    ]),
    open("pen", [
      [360, 362],
      [386, 420],
      [394, 480],
      [386, 545],
      [360, 600],
    ]),
  ],
};

const ghost: Drawing = {
  ...CANVAS,
  strokes: [
    ellipse("head", 300, 250, 92, 88),
    closed("body", [
      [222, 318],
      [378, 318],
      [408, 440],
      [432, 610],
      [392, 650],
      [360, 588],
      [326, 652],
      [292, 588],
      [258, 652],
      [224, 588],
      [172, 640],
      [192, 440],
    ]),
    ellipse("eye", 266, 238, 14, 22),
    ellipse("eye", 335, 239, 15, 21),
    ellipse("mouth", 300, 300, 18, 14, 16),
  ],
};

/** One horn is drawn as a wobbly house shape: the reader cannot tell pointy from round, so it asks (confidence below 0.6). */
const oneEyedMonster: Drawing = {
  ...CANVAS,
  strokes: [
    ellipse("body", 300, 470, 90, 150),
    closed("horn", [
      [215, 335],
      [275, 325],
      [225, 230],
    ]),
    closed("horn", [
      [325, 325],
      [385, 325],
      [385, 265],
      [355, 235],
      [325, 265],
    ]),
    ellipse("eye", 300, 405, 48, 40),
    ellipse("pen", 300, 408, 14, 14, 12),
    open("pen", [
      [235, 520],
      [255, 545],
      [275, 520],
      [295, 545],
      [315, 520],
      [335, 545],
      [355, 520],
    ]),
    box("leg", 225, 615, 55, 75),
    box("leg", 330, 615, 55, 75),
  ],
};

/** The decorations the app offers to start from. */
export const drawings: SeededDrawing[] = [
  { id: "bat", title: "Bat", drawing: bat, skill: 3, heightMm: 100 },
  { id: "jack-o-lantern", title: "Jack-o'-lantern", drawing: jackOLantern, skill: 3, heightMm: 80 },
  { id: "ghost", title: "Ghost", drawing: ghost, skill: 2, heightMm: 150 },
  { id: "one-eyed-monster", title: "One-eyed monster", drawing: oneEyedMonster, skill: 3, heightMm: 100 },
];

// Older monster drawings, kept as test fixtures: they cover shapes the decorations do not (a side view, box
// bodies, arms, a tail, a wobbly house-shaped horn).
const batWingedBox: Drawing = {
  ...CANVAS,
  strokes: [
    box("body", 225, 350, 150, 300),
    box("head", 210, 200, 180, 140),
    closed("wing", [
      [215, 400],
      [60, 320],
      [95, 410],
      [35, 450],
      [110, 480],
      [70, 540],
      [215, 520],
    ]),
    closed("wing", [
      [385, 400],
      [540, 320],
      [505, 410],
      [565, 450],
      [490, 480],
      [530, 540],
      [385, 520],
    ]),
    ellipse("pen", 260, 250, 16, 16, 12),
    ellipse("pen", 340, 250, 16, 16, 12),
    open("pen", [
      [250, 300],
      [270, 320],
      [290, 300],
      [310, 300],
      [330, 320],
      [350, 300],
    ]),
    box("leg", 240, 650, 45, 80),
    box("leg", 315, 650, 45, 80),
  ],
};

const longTailedLizard: Drawing = {
  ...CANVAS,
  strokes: [
    ellipse("body", 260, 450, 75, 150),
    box("head", 180, 160, 160, 110),
    closed("tail", [
      [200, 560],
      [590, 600],
      [590, 610],
      [200, 626],
    ]),
    box("leg", 185, 610, 75, 80),
    box("leg", 310, 610, 75, 80),
    ellipse("eye", 235, 200, 16, 16, 12),
    ellipse("eye", 285, 200, 16, 16, 12),
    ellipse("pen", 235, 200, 6, 6, 10),
    ellipse("pen", 285, 200, 6, 6, 10),
    open("pen", [
      [225, 235],
      [260, 250],
      [295, 235],
    ]),
  ],
};

const wobblyCyclops: Drawing = {
  ...CANVAS,
  strokes: [
    box("body", 210, 380, 180, 260),
    box("head", 225, 220, 150, 150),
    ellipse("eye", 300, 290, 40, 34),
    ellipse("pen", 300, 292, 12, 12, 12),
    closed("horn", [
      [280, 210],
      [320, 210],
      [320, 170],
      [300, 150],
      [280, 170],
    ]),
    box("arm", 130, 420, 70, 40),
    box("arm", 400, 420, 70, 40),
    box("leg", 230, 650, 50, 80),
    box("leg", 320, 650, 50, 80),
  ],
};

/** Test fixtures only; the app does not offer them. */
export const fixtureDrawings: SeededDrawing[] = [
  { id: "bat-winged-box", title: "Bat-winged box monster", drawing: batWingedBox, skill: 1, heightMm: 100 },
  { id: "long-tailed-lizard", title: "Long-tailed lizard", drawing: longTailedLizard, skill: 2, heightMm: 100 },
  { id: "wobbly-cyclops", title: "Cyclops with a wobbly horn", drawing: wobblyCyclops, skill: 2, heightMm: 120 },
];
