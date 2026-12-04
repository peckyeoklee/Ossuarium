// The paper side of a plan: nets for the parts the engine chose to make from card, laid out on A4 sheets,
// with the checks that say whether the monster glues together. Core decides make or buy; this file builds.
import type { Plan, Skill } from "../../core/types";
import { attaches, closes, fitsSheet, overlapFree } from "./checks";
import { isView } from "./layout";
import { attachFor, grown, sizeAll, specFor, type Sized } from "./model";
import { buildNet } from "./nets";
import { shapeOfMakeId } from "./options";
import type { Frame, PaperPart } from "./reading";
import { ageBands } from "./skill";
import { shelfPack } from "./sheets";
import { SHAPE_NAME } from "./taxonomy";
import type { Net, Shape, Side, Vec2 } from "./types";

export const WONT_GLUE = "Won't glue yet";
export const NO_BODY = "Draw a body first";

export interface Made {
  part: PaperPart;
  shape: Shape;
  net: Net;
  size: Sized;
}

export interface Bought {
  part: PaperPart;
  tier: string;
}

export interface PaperBuild {
  frame: Frame;
  /** every part still in the plan, made, bought or neither */
  parts: PaperPart[];
  made: Made[];
  bought: Bought[];
  steps: { partId: string; text: string; skill: Skill }[];
}

const SIDE_WORDS: Record<Side, string> = { top: "top", bottom: "bottom", left: "left side", right: "right side", front: "front", back: "back" };

function stepFor(part: PaperPart, parent: PaperPart | null, shape: Shape, net: Net): string {
  const side = part.place.side.value as Side;
  const finish = parent ? `glue it to the ${SIDE_WORDS[side]} of the ${parent.label.toLowerCase()}` : "stand it up";
  const letters = net.tabs.map((t) => t.label).filter((l) => l !== "");
  const tabs = letters.length > 0 ? `, glue tabs ${letters[0]} to ${letters[letters.length - 1]} to their matching letters` : "";
  const what = shape === "cutout" ? (net.tabs.length > 0 ? "flat shape, fold its tab back" : "flat shape") : `${SHAPE_NAME[shape]}, fold on the dashed lines${tabs}`;
  const copies = part.place.copies.value.n > 1 ? `make ${part.place.copies.value.n}: ` : "";
  return `${part.label}: ${copies}cut out the ${what}, then ${finish}`;
}

/**
 * Builds the nets for every part the plan chose to make (a recipe option), sized from the drawing for the
 * age band and height. Bought parts keep their place in the layout but get no net.
 */
export function buildPaper(frame: Frame, parts: readonly PaperPart[], plan: Pick<Plan, "parts">, skill: Skill, heightMm: number): PaperBuild {
  const band = ageBands[skill];
  const inPlan = parts.filter((p) => plan.parts.some((r) => r.partId === p.id));
  const makes = new Map<string, Shape>();
  const buys = new Map<string, string>();
  for (const r of plan.parts) {
    if (r.status !== "chosen") continue;
    const shape = r.option.kind === "recipe" ? shapeOfMakeId(r.option.id) : null;
    if (shape) makes.set(r.partId, shape);
    else if (r.option.kind === "purchase") buys.set(r.partId, r.option.tier);
  }
  const view = isView(frame.view.value) ? frame.view.value : "front";
  const sizes = sizeAll(inPlan, view, heightMm, { minEdge: band.minEdge, shapeOf: (p) => makes.get(p.id) ?? "cutout" });
  const byId = new Map(inPlan.map((p) => [p.id, p]));
  const made: Made[] = [];
  const steps: PaperBuild["steps"] = [];
  for (const part of inPlan) {
    const parent = part.place.parent.value === null ? null : (byId.get(part.place.parent.value) ?? null);
    const shape = makes.get(part.id);
    if (shape) {
      const size = sizes.get(part.id)!;
      const { spec } = grown(specFor(shape, size), band.minEdge);
      const net = buildNet(part.id, spec, band.tabDepth, size.mmPerPx, attachFor(spec, size, part.place.side.value as Side));
      made.push({ part, shape, net, size });
      steps.push({ partId: part.id, text: stepFor(part, parent, shape, net), skill: shape === "cutout" ? 1 : skill });
    } else if (buys.has(part.id)) {
      const where = parent ? ` to the ${SIDE_WORDS[part.place.side.value as Side]} of the ${parent.label.toLowerCase()}` : "";
      steps.push({ partId: part.id, text: `${part.label}: glue the ${buys.get(part.id)}${where}`, skill: 1 });
    }
  }
  return { frame, parts: inPlan, made, bought: [...buys].map(([id, tier]) => ({ part: byId.get(id)!, tier })), steps };
}

interface Piece {
  partId: string;
  label: string;
  category: string;
  art: Vec2[][];
  /** a flat cut-out's drawn outline, in 0..1 of its drawn box (like `art`): the line to cut, dents and all */
  cut?: Vec2[];
  net: Net;
}

export interface Placement extends Piece {
  /** where the net goes on the sheet, mm */
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export interface Sheet {
  placements: Placement[];
}

export const cutOf = (part: PaperPart, net: Net): Vec2[] | undefined => {
  const { outline, box } = part.attrs;
  if (net.spec.shape !== "cutout" || !outline || outline.length < 3) return undefined;
  return outline.map((q) => ({ x: (q.x - box.x) / (box.w || 1), y: (q.y - box.y) / (box.h || 1) }));
};

const piecesOf = (build: PaperBuild): Piece[] =>
  build.made.map(({ part, net }) => {
    const cut = cutOf(part, net);
    return { partId: part.id, label: part.label, category: part.category, art: part.attrs.art, ...(cut ? { cut } : {}), net };
  });

export function layoutSheets(build: PaperBuild): Sheet[] {
  const pieces = piecesOf(build);
  return shelfPack(pieces.map((p) => p.net.bbox)).map((slots) => ({
    placements: slots.map(({ index, ...slot }) => ({ ...pieces[index]!, ...slot })),
  }));
}

const CHECKS: { holds: (p: Piece) => boolean; reason: (label: string) => string }[] = [
  { holds: (p) => closes(p.net), reason: (l) => `${l}: the net does not close up` },
  { holds: (p) => overlapFree(p.net), reason: (l) => `${l}: pieces of the net overlap` },
  { holds: (p) => fitsSheet(p.net), reason: (l) => `${l}: too big for one sheet of A4; pick a smaller size` },
  { holds: (p) => p.category === "body" || attaches(p.net), reason: (l) => `${l}: nothing glues it to the monster` },
];

export const sheetsText = (n: number) => `${n} ${n === 1 ? "sheet" : "sheets"} of A4`;

export interface PaperVerdict {
  ok: boolean;
  headline: string;
  reasons: string[];
  sheets: number;
}

/** Whether the made nets glue together: each net closes, has no overlap, fits a sheet and has a way to glue on. */
export function paperVerdict(build: PaperBuild): PaperVerdict {
  const pieces = piecesOf(build);
  const noBody = build.parts.some((p) => p.category === "body") ? [] : [NO_BODY];
  const failed = CHECKS.flatMap((check) => pieces.filter((p) => !check.holds(p)).map((p) => check.reason(p.label)));
  const reasons = [...noBody, ...failed];
  const sheets = layoutSheets(build).length;
  if (reasons.length > 0) return { ok: false, headline: WONT_GLUE, reasons, sheets };
  if (pieces.length === 0) return { ok: true, headline: "Nothing to print: every part is a craft supply", reasons: [], sheets: 0 };
  return { ok: true, headline: `Glues together · prints on ${sheetsText(sheets)}`, reasons: [], sheets };
}
