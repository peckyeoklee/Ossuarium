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

const oneEyedBlob: Drawing = {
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
      [385, 335],
      [375, 230],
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

/** One horn is drawn as a wobbly house shape: the reader cannot tell blocky from round, so it asks (confidence below 0.6). */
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

export const drawings: SeededDrawing[] = [
  { id: "one-eyed-blob", title: "One-eyed horned blob", drawing: oneEyedBlob, skill: 3, heightMm: 100 },
  { id: "bat-winged-box", title: "Bat-winged box monster", drawing: batWingedBox, skill: 1, heightMm: 100 },
  { id: "long-tailed-lizard", title: "Long-tailed lizard", drawing: longTailedLizard, skill: 2, heightMm: 100 },
  { id: "wobbly-cyclops", title: "Cyclops with a wobbly horn", drawing: wobblyCyclops, skill: 2, heightMm: 120 },
];
