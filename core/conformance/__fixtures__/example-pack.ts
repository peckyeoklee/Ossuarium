import { definePack, type Level } from "../../pack";
import type { Judged, Part, Skill } from "../../types";

type Tier = "careful" | "quick";
interface Attrs {
  size: number;
}
interface Payload {
  sheets: number;
}
interface Settings {
  sheets: number;
}

const level = (n: Skill, example: string): Level => ({ level: n, label: `Level ${n}`, examples: [example] });

const option = (part: Part<Attrs>, tier: Tier, cost: number, minutes: number, skill: Skill, sheets: number) => ({
  id: `${part.id}-${tier}`,
  partId: part.id,
  tier,
  label: `${tier} ${part.label}`,
  cost,
  minutes,
  skill,
  steps: [`Cut the ${part.label}`, `Glue the ${part.label}`],
  payload: { sheets },
});

async function judge(part: Part<Attrs>): Promise<Judged<Tier, Payload>> {
  const s = part.attrs.size;
  if (part.category === "frame") {
    return { options: [option(part, "careful", 0, 8 * s, 2, 1), option(part, "quick", 3, 3 * s, 1, 1)], excluded: [] };
  }
  if (part.category === "shade") {
    return {
      options: [option(part, "careful", 0, 10 * s, 3, 2), option(part, "quick", 4, 4 * s, 1, 1)],
      excluded: [
        {
          option: { ...option(part, "careful", 0, 30, 5, 1), id: `${part.id}-stained-glass`, label: "stained glass" },
          reason: "needs tracing paper, which this pack does not stock",
        },
      ],
    };
  }
  return { options: [option(part, "careful", 0, 5, 2, 0), option(part, "quick", 1, 2, 1, 0)], excluded: [] };
}

export default definePack({
  id: "example",
  name: "Paper lantern",
  tiers: { careful: { label: "Careful" }, quick: { label: "Quick" } },
  taxonomy: [
    { id: "frame", label: "Frame", tiers: ["careful", "quick"], hints: ["the ring that holds the shape"] },
    { id: "shade", label: "Shade", tiers: ["careful", "quick"], hints: ["the paper that lets light through"] },
    { id: "handle", label: "Handle", tiers: ["careful", "quick"], hints: ["the strip you carry it by"] },
  ],
  difficulty: [
    level(1, "cut a straight strip"),
    level(2, "cut a curve"),
    level(3, "fold a pleat"),
    level(4, "score and fold card"),
    level(5, "cut tracing paper"),
  ],
  objective: { label: "Effort", unit: "points", format: (n) => `${n} pt` },
  judge,
  verdict(plan, settings: Settings) {
    const sheets = plan.chosen.reduce((n, c) => n + c.option.payload.sheets, 0);
    return sheets <= settings.sheets
      ? { ok: true, headline: `Ready · needs ${sheets} sheets`, reasons: [] }
      : { ok: false, headline: "Not yet", reasons: [`needs ${sheets} sheets > ${settings.sheets}`] };
  },
  theme: { layout: "grid", tokens: { ink: "#222222", paper: "#fff8e7" }, copy: { title: "Paper lantern" } },
  fixtures: [
    {
      id: "round-lantern",
      title: "Round lantern",
      seeded: true,
      parts: [
        { id: "frame", category: "frame", label: "frame", confidence: 0.9, attrs: { size: 2 } },
        { id: "shade", category: "shade", label: "shade", confidence: 0.5, attrs: { size: 2 } },
        { id: "handle", category: "handle", label: "handle", confidence: 1, attrs: { size: 1 } },
      ],
      settings: { sheets: 4 },
      minutes: 45,
      skill: 3,
      budget: 10,
    },
  ],
});
