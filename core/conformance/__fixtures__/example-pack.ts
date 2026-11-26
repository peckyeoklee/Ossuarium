import { definePack, type Category, type Level } from "../../pack";
import type { Judged, Part, Placement, Skill } from "../../types";
import { defaultPlacement, seen, WHOLE } from "../../vision";

type Tier = "careful" | "quick" | "skip";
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
  id: tier,
  partId: part.id,
  tier,
  label: `${tier} ${part.label}`,
  cost,
  minutes,
  skill,
  steps: tier === "skip" ? [`Leave the ${part.label} off`] : [`Cut the ${part.label}`, `Glue the ${part.label}`],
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
          option: { ...option(part, "careful", 0, 30, 5, 1), id: "stained-glass", label: "stained glass" },
          reason: "needs tracing paper, which this pack does not stock",
        },
      ],
    };
  }
  if (part.category === "handle") {
    const careful = option(part, "careful", 0, 5, 2, 0);
    const quick = option(part, "quick", 1, 2, 1, 0);
    return s < 2
      ? { options: [quick], excluded: [{ option: careful, reason: "too short to curl by hand" }] }
      : { options: [careful, quick], excluded: [] };
  }
  return {
    options: [option(part, "careful", 0, 4, 2, 0), option(part, "quick", 1, 1, 1, 0), option(part, "skip", 5, 0, 1, 0)],
    excluded: [],
  };
}

const taxonomy: Category<Tier>[] = [
  { id: "frame", label: "Frame", tiers: ["careful", "quick"], hints: ["the ring that holds the shape"] },
  { id: "shade", label: "Shade", tiers: ["careful", "quick"], hints: ["the paper that lets light through"], defaults: { side: "around" } },
  { id: "handle", label: "Handle", tiers: ["careful", "quick"], hints: ["the strip you carry it by"], defaults: { side: "top" } },
  {
    id: "tassel",
    label: "Tassel",
    tiers: ["careful", "quick", "skip"],
    hints: ["the paper fringe that hangs below"],
    defaults: { side: "bottom", copies: { n: 2, mirror: false } },
  },
];
const sides = ["top", "bottom", "around", "left", "right"];

const on = (category: string, parent: string | null, place: Partial<Placement> = {}): Placement => ({
  ...defaultPlacement({ taxonomy, sides }, category, WHOLE, seen(parent, 0.9)),
  ...place,
});

export default definePack({
  id: "example",
  name: "Paper lantern",
  tiers: { careful: { label: "Careful" }, quick: { label: "Quick" }, skip: { label: "Leave off" } },
  omitTier: "skip",
  taxonomy,
  views: ["front", "top"],
  sides,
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
      frame: { view: seen("front", 0.9) },
      parts: [
        { id: "frame", category: "frame", label: "frame", confidence: 0.9, attrs: { size: 2 }, place: on("frame", null) },
        { id: "shade", category: "shade", label: "shade", confidence: 0.5, attrs: { size: 2 }, place: on("shade", "frame") },
        {
          id: "handle-left",
          category: "handle",
          label: "left handle",
          confidence: 1,
          attrs: { size: 2 },
          place: on("handle", "frame", { side: seen("left", 0.9), twin: "handle-right" }),
        },
        {
          id: "handle-right",
          category: "handle",
          label: "right handle",
          confidence: 1,
          attrs: { size: 1 },
          place: on("handle", "frame", { side: seen("right", 0.9), twin: "handle-left" }),
        },
        { id: "tassel", category: "tassel", label: "tassel", confidence: 1, attrs: { size: 1 }, place: on("tassel", "frame") },
      ],
      settings: { sheets: 4 },
      minutes: 45,
      skill: 3,
      budget: 10,
    },
  ],
});
