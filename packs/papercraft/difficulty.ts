import type { Level } from "../../core/pack";
import type { Skill } from "../../core/types";

export interface AgeBand {
  label: string;
  example: string;
  minEdge: number;
  tabDepth: number;
  cutMmPerSecond: number;
  secondsPerTab: number;
}

export const ageBands: Record<Skill, AgeBand> = {
  1: {
    label: "Ages 5–6",
    example: "Fold a box from a cross-shaped net",
    minEdge: 25,
    tabDepth: 12,
    cutMmPerSecond: 4,
    secondsPerTab: 25,
  },
  2: {
    label: "Ages 7–8",
    example: "Fold a square pyramid horn",
    minEdge: 20,
    tabDepth: 10,
    cutMmPerSecond: 6,
    secondsPerTab: 20,
  },
  3: {
    label: "Ages 9–10",
    example: "Fold a hexagonal prism with two six-sided ends",
    minEdge: 15,
    tabDepth: 8,
    cutMmPerSecond: 8,
    secondsPerTab: 15,
  },
  4: {
    label: "Ages 11+",
    example: "Glue faces as small as 10 mm neatly",
    minEdge: 10,
    tabDepth: 7,
    cutMmPerSecond: 11,
    secondsPerTab: 10,
  },
  5: {
    label: "Adult helper",
    example: "Cut and glue 6 mm faces and tabs",
    minEdge: 6,
    tabDepth: 6,
    cutMmPerSecond: 15,
    secondsPerTab: 6,
  },
};

const level = (skill: Skill): Level => ({ level: skill, label: ageBands[skill].label, examples: [ageBands[skill].example] });

export const difficulty = [level(1), level(2), level(3), level(4), level(5)] as const;
