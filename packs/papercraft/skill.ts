import type { Skill } from "../../core/types";

/** One age band per skill level. minEdge and tabDepth (mm) size the nets so a child of that age can crease and glue them. */
export interface AgeBand {
  label: string;
  example: string;
  minEdge: number;
  tabDepth: number;
}

export const ageBands: Record<Skill, AgeBand> = {
  1: { label: "Ages 5–6", example: "Fold a box from a cross-shaped net", minEdge: 25, tabDepth: 12 },
  2: { label: "Ages 7–8", example: "Fold a square pyramid horn", minEdge: 20, tabDepth: 10 },
  3: { label: "Ages 9–10", example: "Fold a hexagonal prism with two six-sided ends", minEdge: 15, tabDepth: 8 },
  4: { label: "Ages 11+", example: "Glue faces as small as 10 mm neatly", minEdge: 10, tabDepth: 7 },
  5: { label: "Adult helper", example: "Cut and glue 6 mm faces and tabs", minEdge: 6, tabDepth: 6 },
};

export const skillScale: Record<Skill, { label: string; example: string }> = {
  1: { label: ageBands[1].label, example: ageBands[1].example },
  2: { label: ageBands[2].label, example: ageBands[2].example },
  3: { label: ageBands[3].label, example: ageBands[3].example },
  4: { label: ageBands[4].label, example: ageBands[4].example },
  5: { label: ageBands[5].label, example: ageBands[5].example },
};
