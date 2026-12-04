import type { InstructCtx, InstructText } from "../../core/pack";
import type { Option, Part } from "../../core/types";

// Optional hook: the wording of one manual step. Core still decides the order, the grouping
// and the drawings. Called with the step's first part; ctx.siblings are the rest of the step.
const how = (chosen: Option | null, made: string, bought: string): string =>
  chosen?.kind === "recipe" ? made : chosen?.kind === "free" ? "Use an offcut you already have." : bought;

export function instruct(part: Part, chosen: Option | null, ctx: InstructCtx): InstructText {
  const n = part.copies + ctx.siblings.reduce((sum, p) => sum + p.copies, 0);
  const onto = ctx.parent ? ctx.parent.label.toLowerCase() : "base";
  switch (part.category) {
    case "base":
      return {
        title: `Lay the ${part.label.toLowerCase()} flat`,
        text: how(chosen, "Cut a square from the pine plank and sand the edges.", "Lay the pre-cut board face up."),
      };
    case "post":
      return {
        title: n > 1 ? `Stand the ${n} posts on the base` : "Stand the post on the base",
        text: how(chosen, "Saw the dowel to length, then glue each post upright.", "Glue each dowel upright."),
        tips: ["Check each post is upright with a set square before the glue sets."],
      };
    case "pole":
      return {
        title: "Stand the pole on the ground plate",
        text: how(chosen, "Saw the dowel to length and glue it upright.", "Glue the dowel upright in the middle."),
      };
    case "body":
      return {
        title: `Fix the body to the ${onto}`,
        text: how(chosen, "Glue and nail 4 walls and a floor into a box, then glue it down.", "Glue the ready-made box down."),
      };
    case "roof":
      return {
        title: "Put the roof on",
        text: how(chosen, "Cut 2 sloped panels, join them at the ridge and glue them on.", "Assemble the roof kit and glue it on."),
        tips: ["Leave an overhang so rain drips clear of the walls."],
      };
    case "perch":
      return { title: "Push the perch into the front", text: "Drill a hole below the entrance and glue the dowel in." };
    default:
      return { title: "Screw in the hanging hook", text: "Screw the hook into the top of the roof by hand." };
  }
}
