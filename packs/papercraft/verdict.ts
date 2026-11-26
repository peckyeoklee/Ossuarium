import type { Verdict } from "../../core/types";
import { attaches, closes, fitsSheet, overlapFree } from "./checks";
import { shelfPack } from "./pack";
import type { Net, PaperPlan, PaperSettings, Vec2 } from "./types";

export const WONT_GLUE = "Won't glue yet";
export const NO_BODY = "Draw a body first";

interface Piece {
  partId: string;
  label: string;
  category: string;
  art: Vec2[][];
  net: Net;
}

export interface Placement extends Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  rotated: boolean;
}

export interface Sheet {
  placements: Placement[];
}

const piecesOf = (plan: PaperPlan): Piece[] =>
  plan.chosen.flatMap(({ part, option }) =>
    option.payload
      ? [{ partId: part.id, label: part.label, category: part.category, art: part.attrs.art, net: option.payload }]
      : [],
  );

export function layoutSheets(plan: PaperPlan): Sheet[] {
  const pieces = piecesOf(plan);
  return shelfPack(pieces.map((p) => p.net.bbox)).map((slots) => ({
    placements: slots.map(({ index, ...slot }) => ({ ...pieces[index]!, ...slot })),
  }));
}

const CHECKS: { holds: (p: Piece) => boolean; reason: (label: string) => string }[] = [
  { holds: (p) => closes(p.net), reason: (l) => `${l}: the net does not close up` },
  { holds: (p) => overlapFree(p.net), reason: (l) => `${l}: pieces of the net overlap` },
  { holds: (p) => fitsSheet(p.net), reason: (l) => `${l}: too big for one sheet of A4` },
  { holds: (p) => p.category === "body" || attaches(p.net), reason: (l) => `${l}: nothing glues it to the monster` },
];

const sheets = (n: number) => `${n} ${n === 1 ? "sheet" : "sheets"} of A4`;

export function verdict(plan: PaperPlan, settings: PaperSettings): Verdict {
  const pieces = piecesOf(plan);
  const noBody = plan.chosen.some((c) => c.part.category === "body") ? [] : [NO_BODY];
  const failed = CHECKS.flatMap((check) => pieces.filter((p) => !check.holds(p)).map((p) => check.reason(p.label)));
  const reasons = [...noBody, ...failed];
  if (reasons.length > 0) return { ok: false, headline: WONT_GLUE, reasons };
  const count = layoutSheets(plan).length;
  if (count > settings.sheetLimit) {
    return { ok: false, headline: WONT_GLUE, reasons: [`needs ${sheets(count)}, more than the limit of ${settings.sheetLimit}`] };
  }
  return { ok: true, headline: `Glues together · needs ${sheets(count)} · about ${plan.totals.minutes} min`, reasons: [] };
}
