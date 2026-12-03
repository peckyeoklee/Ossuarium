// Pure helpers for the playground. No React, no engine edits.
import type { Model, Part, Price, Shape } from "../../../core/index";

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

// ---- Your own input ----

/** One editable row of the parts table. Numbers stay text until the engine reads them. */
export interface Draft {
  id: string;
  category: string;
  label: string;
  confidence: string;
  parent: string; // "" = no parent (root)
  copies: string;
  noSolid: boolean; // shape null: no solid (glue, finish)
}

/** Text to a number. Blank gives NaN so the engine's own range error names the field. */
const num = (t: string): number => (t.trim() === "" ? NaN : Number(t));

/** A draft row to a core Part. Never throws: a bad number goes to the engine, which names it. */
export function draftToPart(d: Draft): Part {
  const confidence = num(d.confidence);
  return {
    id: d.id.trim(),
    category: d.category,
    label: d.label,
    confidence,
    parent: d.parent === "" ? null : d.parent,
    copies: num(d.copies),
    ...(d.noSolid ? { shape: null } : {}),
    needsConfirm: confidence < 0.6,
  };
}

export function partToDraft(p: Part): Draft {
  return { id: p.id, category: p.category, label: p.label, confidence: String(p.confidence), parent: p.parent ?? "", copies: String(p.copies), noSolid: p.shape === null };
}

export function newDraft(drafts: Draft[], category: string): Draft {
  let n = drafts.length + 1;
  while (drafts.some((d) => d.id === `part-${n}`)) n++;
  return { id: `part-${n}`, category, label: "", confidence: "1", parent: "", copies: "1", noSolid: false };
}

/** Parts as JSON text, the same shape as core `Part` (without needsConfirm, which the engine works out). */
export function partsToJson(parts: Part[]): string {
  return JSON.stringify(
    parts.map(({ needsConfirm: _n, ...p }) => p),
    null,
    2,
  );
}

export const EXAMPLE_PARTS_JSON = partsToJson([
  { id: "base", category: "base", label: "Base board", confidence: 0.95, parent: null, copies: 1, needsConfirm: false },
  { id: "body", category: "body", label: "Birdhouse body", confidence: 0.6, parent: "base", copies: 1, needsConfirm: false },
]);

const isShape = (v: unknown): v is Shape =>
  typeof v === "object" && v !== null && ["w", "h", "d"].every((k) => typeof (v as Record<string, unknown>)[k] === "number");

/** Parse pasted parts JSON. Checks the shape only; ranges and the tree are checked by the engine. */
export function parsePartsJson(text: string, categories: readonly string[]): { ok: true; parts: Part[] } | { ok: false; error: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${e instanceof Error ? e.message : String(e)}` };
  }
  if (!Array.isArray(data)) return { ok: false, error: "Expected a list of parts: [ { ... }, ... ]" };
  const parts: Part[] = [];
  for (const [i, raw] of data.entries()) {
    const at = `part ${i + 1}`;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, error: `${at}: expected an object` };
    const r = raw as Record<string, unknown>;
    for (const k of ["id", "category", "label"] as const) if (typeof r[k] !== "string") return { ok: false, error: `${at}: "${k}" must be text` };
    if (typeof r.confidence !== "number") return { ok: false, error: `${at}: "confidence" must be a number from 0 to 1` };
    if (r.parent !== null && typeof r.parent !== "string") return { ok: false, error: `${at}: "parent" must be a part id or null` };
    if (r.copies !== undefined && typeof r.copies !== "number") return { ok: false, error: `${at}: "copies" must be a whole number from 1` };
    if (r.shape !== undefined && r.shape !== null && !isShape(r.shape)) return { ok: false, error: `${at}: "shape" must be null or { "w": n, "h": n, "d": n }` };
    if (!categories.includes(r.category as string)) return { ok: false, error: `${at}: category "${String(r.category)}" is not in this pack (use ${categories.join(", ")})` };
    parts.push({
      id: r.id as string,
      category: r.category as string,
      label: r.label as string,
      confidence: r.confidence,
      parent: r.parent as string | null,
      copies: (r.copies as number | undefined) ?? 1,
      ...(r.shape !== undefined ? { shape: r.shape as Shape | null } : {}),
      needsConfirm: r.confidence < 0.6,
    });
  }
  return { ok: true, parts };
}

/** Dollars text to integer cents. Blank is an error here (unlike budget). */
export function dollarsToCents(text: string): { ok: true; cents: number } | { ok: false; error: string } {
  if (text.trim() === "") return { ok: false, error: "Type a price in dollars, like 12 or 12.50." };
  const r = parseBudget(text);
  return r.ok ? { ok: true, cents: r.cents as number } : r;
}

/** A hand-typed price for one price key. */
export interface PriceDraft {
  dollars: string;
  currency: string;
  source: string;
  url: string;
  capturedAt: string;
}
export const emptyPriceDraft = (): PriceDraft => ({ dollars: "", currency: "USD", source: "", url: "", capturedAt: "" });

/** All blank = "no price found". Missing source, URL or date = refused (never a price without evidence). Kind is always "seeded". */
export function parsePriceDraft(d: PriceDraft): { ok: true; price: Price | null } | { ok: false; error: string } {
  if ([d.dollars, d.source, d.url, d.capturedAt].every((t) => t.trim() === "")) return { ok: true, price: null };
  const cents = dollarsToCents(d.dollars);
  if (!cents.ok) return cents;
  if (d.currency.trim() === "") return { ok: false, error: "Refused: add a currency." };
  if (d.source.trim() === "") return { ok: false, error: "Refused: a price needs a source name." };
  if (!/^https?:\/\/\S+$/.test(d.url.trim())) return { ok: false, error: "Refused: a price needs a source URL starting with http:// or https://." };
  const date = d.capturedAt.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, error: "Refused: a price needs a capture date like 2026-12-02." };
  return { ok: true, price: { cents: cents.cents, currency: d.currency.trim().toUpperCase(), source: d.source.trim(), url: d.url.trim(), capturedAt: date, kind: "seeded" } };
}

/** Typed prices to the map the engine reads, plus a message per refused key. */
export function parsePrices(drafts: Record<string, PriceDraft>): { map: Record<string, Price>; errors: Record<string, string> } {
  const map: Record<string, Price> = {};
  const errors: Record<string, string> = {};
  for (const [key, d] of Object.entries(drafts)) {
    const r = parsePriceDraft(d);
    if (!r.ok) errors[key] = r.error;
    else if (r.price) map[key] = r.price;
  }
  return { map, errors };
}
