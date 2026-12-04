import type { InstructCtx, InstructText } from "../../core/pack";
import type { Anchor, Option, Part } from "../../core/types";
import { shapeOfMakeId } from "./options";
import { kinds, SHAPE_NAME } from "./taxonomy";
import type { PartTool, Shape } from "./types";

// The Instruct hook: one step's fold-and-glue wording. Short and concrete; no times, no engine words.

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (word: string) => (/(s|x|ch|sh)$/.test(word) ? `${word}es` : `${word}s`);

/** Where on its parent a part goes, as words: "on top of the body". */
function whereOn(anchor: Anchor | undefined, parent: string, both: boolean): string {
  switch (anchor ?? "top") {
    case "top":
      return `on top of the ${parent}`;
    case "bottom":
      return `under the ${parent}`;
    case "front":
      return `on the front of the ${parent}`;
    case "back":
      return `on the back of the ${parent}`;
    case "left":
    case "right":
      return both ? `one on each side of the ${parent}` : `on the ${anchor} side of the ${parent}`;
  }
}

/** The short place for a title: "on top", "to each side". */
function placeWord(anchor: Anchor | undefined, both: boolean): string {
  const a = anchor ?? "top";
  if (a === "top") return "on top";
  if (a === "bottom") return "underneath";
  if (a === "front" || a === "back") return `on the ${a}`;
  return both ? "to each side" : `to the ${a} side`;
}

const FOLD_TEXT: Record<Exclude<Shape, "cutout">, string> = {
  box: "Score the dashed lines, fold it into a box and glue each lettered tab to its matching letter.",
  pyramid: "Score the dashed lines, fold the sides up to a point and glue the tab inside.",
  triprism: "Score the dashed lines, fold it into a triangle tube and glue the tabs.",
  hexprism: "Score the dashed lines, roll the six sides into a tube, glue the long tab, then fold the two ends in.",
};

export function instruct(part: Part, chosen: Option | null, ctx: InstructCtx): InstructText {
  const copies = part.copies + ctx.siblings.reduce((n, s) => n + s.copies, 0);
  const label = lower(part.label);
  const kind = lower(kinds[part.category as PartTool]?.label ?? part.category);
  const what = copies > 1 ? `${copies} ${plural(kind)}` : label;
  const them = copies > 1 ? "them" : "it";
  const parent = ctx.parent ? lower(ctx.parent.label) : null;
  const both = copies === 2 && (part.shape?.mirror ?? false);
  const where = parent ? whereOn(part.shape?.anchor, parent, both) : "";

  if (chosen === null) {
    return { title: `Leave out the ${what}`, text: `The ${what} ${copies > 1 ? "are" : "is"} not in this build: ${copies > 1 ? "they need" : "it needs"} an older age band, or a craft supply with no price found.` };
  }
  if (chosen.kind !== "recipe") {
    return { title: `Glue on the ${chosen.tier}`, text: parent ? `Glue the ${chosen.tier} ${where}.` : `Stand the ${chosen.tier} up: the rest glues onto it.` };
  }
  const shape = shapeOfMakeId(chosen.id) ?? "cutout";
  if (!parent) {
    if (shape === "cutout") return { title: `Cut out the ${label}`, text: `Cut out the ${label}. Fold the grey tab at the bottom back so it stands up.` };
    return {
      title: `Fold the ${label}`,
      text: `Cut out the ${label}. ${FOLD_TEXT[shape]}`,
      tips: ["Run an empty ballpoint pen along each dashed line first, against a ruler: the card folds cleanly."],
    };
  }
  if (shape === "cutout") {
    const flat = part.shape?.anchor === "front" || part.shape?.anchor === "back";
    const title = both ? `Glue a ${kind} to each side` : `Glue the ${what} ${placeWord(part.shape?.anchor, false)}`;
    const text = flat
      ? `Cut out the ${what} and glue ${them} flat ${where}, where the drawing shows.`
      : `Cut out the ${what}. Fold the grey tab back and glue ${them} ${where}.`;
    return { title, text };
  }
  const name = SHAPE_NAME[shape];
  return {
    title: `Fold the ${what} and glue ${them} ${placeWord(part.shape?.anchor, both)}`,
    text: `Cut out the ${what}. ${FOLD_TEXT[shape]} Glue the grey end ${where}.`,
    ...(copies > 1 ? { tips: [`Fold one ${name} at a time and let it set before the next.`] } : {}),
  };
}
