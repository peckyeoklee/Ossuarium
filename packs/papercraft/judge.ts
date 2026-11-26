import type { JudgeContext, Objective } from "../../core/pack";
import type { Excluded, Judged, Option, Part, Skill } from "../../core/types";
import { fitsSheet } from "./checks";
import { ageBands, type AgeBand } from "./difficulty";
import { distance, sides, type Vec2 } from "./geometry";
import { isView } from "./layout";
import { attachFor, bestShape, FOLD_SKILL, type FoldShape, grown, growthCost, simplification, sizeAll, specFor, type Sized } from "./model";
import { buildNet } from "./nets";
import { kinds, type PartKind } from "./taxonomy";
import type { Net, NetSpec, PaperAttrs, PaperSettings, PartTool, Payload, Shape, ShapeHint, Side, Tier, View } from "./types";

export const SMALL_FACES = "faces too small for this age; make the monster bigger";
export const TOO_BIG = "too big for one sheet; pick a smaller monster";

export const objective: Objective = {
  label: "Simplification",
  unit: "points",
  format: (n) => `${n} ${n === 1 ? "point" : "points"}`,
};

const SKIP_COST = 10;


const SHAPE_NAME: Record<FoldShape, string> = {
  box: "box",
  pyramid: "pyramid",
  triprism: "triangle prism",
  hexprism: "hexagon prism",
};



const perimeter = (poly: readonly Vec2[]) => sides(poly).reduce((s, [a, b]) => s + distance(a, b), 0);

function estimatedMinutes(net: Net, band: AgeBand): number {
  const cutEdges = net.edges.filter((e) => e.kind === "cut").reduce((s, e) => s + distance(e.a, e.b), 0);
  const tabsOutline = net.tabs.reduce((s, t) => s + perimeter(t.poly) - 2 * distance(t.poly[0]!, t.poly[1]!), 0);
  const seconds = (cutEdges + tabsOutline) / band.cutMmPerSecond + net.tabs.length * band.secondsPerTab;
  return Math.ceil(seconds / 60 + 1);
}

const SIDE_WORDS: Record<Side, string> = { top: "top", bottom: "bottom", left: "left side", right: "right side", front: "front", back: "back" };

function stepFor(part: Part<PaperAttrs>, parent: Part<PaperAttrs> | null, shape: Shape, net: Net, minutes: number): string {
  const side = part.place.side.value as Side;
  const finish = parent ? `glue it to the ${SIDE_WORDS[side]} of the ${parent.label.toLowerCase()}` : "stand it up";
  const letters = net.tabs.map((t) => t.label).filter((l) => l !== "");
  const tabs = letters.length > 0 ? `, glue tabs ${letters[0]} to ${letters[letters.length - 1]} to their matching letters` : "";
  const what = shape === "cutout" ? (net.tabs.length > 0 ? "flat shape, fold its tab back" : "flat shape") : `${SHAPE_NAME[shape]}, fold on the dashed lines${tabs}`;
  const copies = part.place.copies.value.n > 1 ? `make ${part.place.copies.value.n}: ` : "";
  return `${part.label}: ${copies}cut out the ${what}, then ${finish} (about ${minutes} min, estimated)`;
}

function paperOption(part: Part<PaperAttrs>, parent: Part<PaperAttrs> | null, shape: Shape, best: Shape, size: Sized, band: AgeBand): Option<Tier, Payload> {
  const { spec, by } = grown(specFor(shape, size), band.minEdge);
  const net = buildNet(part.id, spec, band.tabDepth, size.mmPerPx, attachFor(spec, size, part.place.side.value as Side));
  const minutes = estimatedMinutes(net, band);
  const fold = shape !== "cutout";
  return {
    id: fold ? shape : "flat",
    partId: part.id,
    tier: fold ? "fold" : "flat",
    label: fold ? `Fold a ${SHAPE_NAME[shape]}` : "Flat cut-out",
    cost: simplification(shape, best, part.attrs.hint) + growthCost(by),
    minutes,
    skill: fold ? FOLD_SKILL[shape] : 1,
    steps: [stepFor(part, parent, shape, net, minutes)],
    payload: net,
  };
}

const skipOption = (part: Part<PaperAttrs>): Option<Tier, Payload> => ({
  id: "skip",
  partId: part.id,
  tier: "skip",
  label: "Leave it off",
  cost: SKIP_COST,
  minutes: 0,
  skill: 1,
  steps: [`${part.label}: leave it off`],
  payload: null,
});

export async function judge(part: Part<PaperAttrs>, settings: PaperSettings, ctx: JudgeContext<PaperAttrs>): Promise<Judged<Tier, Payload>> {
  const kind = kinds[part.category as PartTool];
  const band = ageBands[settings.ageBand];
  const view = isView(ctx.frame.view.value) ? ctx.frame.view.value : "front";
  const size = sizeAll(ctx.parts.some((p) => p.id === part.id) ? ctx.parts : [...ctx.parts, part], view, settings.heightCm * 10, { minEdge: band.minEdge, skill: settings.ageBand }).get(part.id)!;
  const best = bestShape(kind, part.attrs.hint);
  const shapes: Shape[] = [...(kind.fold?.shapes ?? []), "cutout"];
  const paper = shapes.map((shape) => paperOption(part, ctx.parent, shape, best, size, band));
  const why = (net: Net) => (!fitsSheet(net) ? TOO_BIG : null);
  const judged = paper.map((option) => ({ option, reason: why(option.payload!) }));
  const excluded = judged.flatMap(({ option, reason }): Excluded<Tier, Payload>[] => (reason ? [{ option, reason }] : []));
  return {
    options: [...judged.filter((j) => j.reason === null).map((j) => j.option), ...(kind.skippable ? [skipOption(part)] : [])],
    excluded,
  };
}
