// Pure helpers for the playground. No React, no engine edits.
import type { Model, Part } from "../../../core/index";

/** Budget text in dollars to integer cents. Blank = unbounded (undefined). 0 is allowed. */
export function parseBudget(text: string): { ok: true; cents: number | undefined } | { ok: false; error: string } {
  const t = text.trim();
  if (t === "") return { ok: true, cents: undefined };
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return { ok: false, error: "Use dollars like 12 or 12.50, or leave blank." };
  return { ok: true, cents: Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || "0") };
}

/** Remove a part; its children move up to its parent. */
export function removePart(parts: Part[], id: string): Part[] {
  const gone = parts.find((p) => p.id === id);
  return parts.filter((p) => p.id !== id).map((p) => (p.parent === id ? { ...p, parent: gone?.parent ?? null } : p));
}

export function renamePart(parts: Part[], id: string, label: string): Part[] {
  return parts.map((p) => (p.id === id ? { ...p, label } : p));
}

/** A new part the user typed is certain (confidence 1). */
export function addPart(parts: Part[], p: { category: string; label: string; parent: string | null }): Part[] {
  let n = parts.length + 1;
  while (parts.some((x) => x.id === `added-${n}`)) n++;
  return [...parts, { id: `added-${n}`, category: p.category, label: p.label, parent: p.parent, copies: 1, confidence: 1, needsConfirm: false }];
}

export const toggle = (set: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(set);
  if (!next.delete(id)) next.add(id);
  return next;
};

export interface Rect {
  partId: string;
  copy: number;
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Front (x, up) or side (z, up) view of the boxes in mm. y grows downward, as in SVG; the ground is y = height. */
export function viewRects(model: Model, view: "front" | "side"): { rects: Rect[]; minX: number; width: number; height: number } {
  const ax = view === "front" ? 0 : 2;
  const rects = model.solids.map((s) => ({
    partId: s.partId,
    copy: s.copy,
    x: s.center[ax] - s.size[ax] / 2,
    y: model.heightMm - (s.center[1] + s.size[1] / 2),
    w: s.size[ax],
    h: s.size[1],
  }));
  const minX = Math.min(0, ...rects.map((r) => r.x));
  const maxX = Math.max(0, ...rects.map((r) => r.x + r.w));
  return { rects, minX, width: maxX - minX, height: model.heightMm };
}
