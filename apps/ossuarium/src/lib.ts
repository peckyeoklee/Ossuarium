// Pure helpers for the Ossuarium flow. No React, no engine state.
import { CONFIRM_BELOW, type Part, type Plan, type Solid } from "../../../core/types";

/** Budget text to integer cents. Blank = no limit (undefined), 0 = free only. Bad input gives "bad". */
export function parseBudget(text: string): number | undefined | "bad" {
  const t = text.trim().replace(/^\$/, "");
  if (t === "") return undefined;
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return "bad";
  const [whole, frac = ""] = t.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** "Make at most" text to a whole number. Blank = no limit. */
export function parseMakes(text: string): number | undefined | "bad" {
  const t = text.trim();
  if (t === "") return undefined;
  return /^\d{1,3}$/.test(t) ? Number(t) : "bad";
}

/** Parts in tree order (parent first) with depth. */
export function treeOrder(parts: readonly Part[]): { part: Part; depth: number }[] {
  const out: { part: Part; depth: number }[] = [];
  const ids = new Set(parts.map((p) => p.id));
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const p of parts) {
      const here = parent === null ? p.parent === null || !ids.has(p.parent) : p.parent === parent;
      if (!here || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ part: p, depth });
      walk(p.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export const lowSure = (p: Part): boolean => p.confidence < CONFIRM_BELOW;

export interface Box {
  partId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Front view (x right, y up) of solids as boxes, y measured down from the top, scaled to fit width x height. */
export function frontBoxes(solids: readonly Solid[], width: number, height: number): Box[] {
  if (solids.length === 0) return [];
  const x0 = Math.min(...solids.map((s) => s.center[0] - s.size[0] / 2));
  const x1 = Math.max(...solids.map((s) => s.center[0] + s.size[0] / 2));
  const y0 = Math.min(...solids.map((s) => s.center[1] - s.size[1] / 2));
  const y1 = Math.max(...solids.map((s) => s.center[1] + s.size[1] / 2));
  const k = Math.min(width / Math.max(x1 - x0, 1), height / Math.max(y1 - y0, 1));
  return solids.map((s) => ({
    partId: s.partId,
    x: (s.center[0] - s.size[0] / 2 - x0) * k,
    y: (y1 - (s.center[1] + s.size[1] / 2)) * k,
    w: s.size[0] * k,
    h: s.size[1] * k,
  }));
}

/** Plain-text shopping list for the clipboard. */
export function shoppingText(plan: Plan, fmt: (c: number) => string, title: string): string {
  const lines = plan.shopping.map((l) => `- ${l.label}${l.qty > 1 ? ` x${l.qty}` : ""}: ${fmt(l.cents)} (${l.price.url})`);
  const src = plan.shopping[0]?.price;
  return [
    `${title} shopping list`,
    ...lines,
    `Total: ${fmt(plan.totalCents)}${plan.unpriced ? `, ${plan.unpriced} unpriced` : ""}`,
    ...(src ? [`Prices: ${src.kind}, ${src.source}, ${src.capturedAt}`] : []),
  ].join("\n");
}
