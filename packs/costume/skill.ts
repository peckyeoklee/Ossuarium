import type { Skill } from "../../core/types";

export const skillScale: Record<Skill, { label: string; example: string }> = {
  1: { label: "No tools", example: "order a wig, or mix face paint from cornstarch and cream" },
  2: { label: "Scissors, glue, dye", example: "tea-dye a sheet and tatter the hem" },
  3: { label: "Hot glue, foam, hand-sewing", example: "build a craft-foam hat" },
  4: { label: "Machine sewing, patterns", example: "sew a lined cape from a pattern" },
  5: { label: "Moulding, casting, wiring", example: "cast a latex prosthetic" },
};
