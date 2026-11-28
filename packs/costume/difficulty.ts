import type { Level } from "../../core/pack";

export const difficulty = [
  { level: 1, label: "No tools", examples: ["order a wig", "put on a cape you own"] },
  { level: 2, label: "Scissors, glue, dye", examples: ["tea-dye a sheet", "tatter a hem with scissors"] },
  { level: 3, label: "Hot glue, foam, hand-sewing", examples: ["build a craft-foam hat", "hand-sew boot covers"] },
  { level: 4, label: "Machine sewing, patterns", examples: ["sew a lined cape from a pattern"] },
  { level: 5, label: "Moulding, casting, wiring", examples: ["cast a latex prosthetic", "wire a light into a prop"] },
] as const satisfies readonly [Level, Level, Level, Level, Level];
