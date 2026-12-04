// Pure helpers for the lab UI. No React, no engine state: easy to test.
import type { Part, PartResult, Plan, Skill, Solid } from "../../../core/types";

export type Tone = "buy" | "make" | "free" | "own" | "covered" | "blocked" | "warn" | "wait";

export interface Status {
  tone: Tone;
  badge: string;
  detail: string;
  cents: number | null;
}

/** One line of plain words for each engine result. */
export function statusOf(result: PartResult | undefined, fmt: (c: number) => string, nameOf: (id: string) => string = (id) => id): Status {
  if (!result) return { tone: "wait", badge: "—", detail: "not planned", cents: null };
  switch (result.status) {
    case "needsConfirm":
      return { tone: "wait", badge: "Confirm?", detail: "Unsure read. Confirm it to plan it.", cents: null };
    case "blocked":
      return { tone: "blocked", badge: "Too hard", detail: `Needs skill ${result.lowestSkillNeeded} or higher`, cents: null };
    case "unpriced":
      return { tone: "warn", badge: "No price", detail: "No price found for any option", cents: null };
    case "notFree":
      return { tone: "warn", badge: "Not free", detail: `No free option. Cheapest is ${fmt(result.gapCents)}`, cents: null };
    case "chosen": {
      const o = result.option;
      if (result.coveredBy) return { tone: "covered", badge: "Covered", detail: `Comes with ${nameOf(result.coveredBy)}`, cents: 0 };
      if (o.tier === "own") return { tone: "own", badge: "Own it", detail: "You already have this", cents: 0 };
      const tone: Tone = o.kind === "purchase" ? "buy" : o.kind === "recipe" ? "make" : "free";
      const badge = tone === "buy" ? "Buy" : tone === "make" ? "Make" : "Free";
      return { tone, badge, detail: o.tier, cents: o.cost };
    }
  }
}

/** Dollars typed by a person into integer cents. Empty or bad input gives null. */
export function dollarsToCents(text: string): number | null {
  const t = text.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null;
  const [whole, frac = ""] = t.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Parts in tree order (parent before children) with their depth, for an indented list. */
export function treeOrder(parts: readonly Part[]): { part: Part; depth: number }[] {
  const out: { part: Part; depth: number }[] = [];
  const ids = new Set(parts.map((p) => p.id));
  const seen = new Set<string>();
  const walk = (parent: string | null, depth: number) => {
    for (const p of parts) {
      const isRoot = parent === null ? p.parent === null || !ids.has(p.parent) : p.parent === parent;
      if (!isRoot || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ part: p, depth });
      walk(p.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export interface Counts {
  parts: number;
  waiting: number;
  blocked: number;
  chosen: number;
  optionsChecked: number;
}

export function countsOf(plan: Plan, parts: readonly Part[]): Counts {
  let waiting = 0, blocked = 0, chosen = 0, optionsChecked = 0;
  for (const r of plan.parts) {
    if (r.status === "needsConfirm") waiting++;
    if (r.status === "blocked") blocked++;
    if (r.status === "chosen") chosen++;
    if ("excluded" in r) optionsChecked += r.excluded.length + (r.status === "chosen" ? 1 : 0);
  }
  return { parts: parts.length, waiting, blocked, chosen, optionsChecked };
}

// ---- isometric view of the model ----

export type Pt = [number, number];
export interface Face {
  partId: string;
  side: "top" | "left" | "right";
  points: Pt[];
}

const COS = Math.cos(Math.PI / 6);
const SIN = Math.sin(Math.PI / 6);
/** x right-back, z left-back, y up. Larger x+z is nearer the viewer. */
export const iso = (x: number, y: number, z: number): Pt => [(x - z) * COS, (x + z) * SIN - y];

/** Faces of every solid, drawn far to near, plus a viewBox that fits them. */
export function isoFaces(solids: readonly Solid[], pad = 12): { faces: Face[]; viewBox: string } {
  const boxes = solids.map((s) => {
    const [cx, cy, cz] = s.center;
    const [w, h, d] = s.size;
    return { id: s.partId, x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2, z0: cz - d / 2, z1: cz + d / 2 };
  });
  boxes.sort((a, b) => a.x0 + a.z0 + a.y0 - (b.x0 + b.z0 + b.y0));
  const faces: Face[] = [];
  for (const b of boxes) {
    faces.push({ partId: b.id, side: "left", points: [iso(b.x0, b.y0, b.z1), iso(b.x1, b.y0, b.z1), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)] });
    faces.push({ partId: b.id, side: "right", points: [iso(b.x1, b.y0, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x1, b.y0, b.z1)] });
    faces.push({ partId: b.id, side: "top", points: [iso(b.x0, b.y1, b.z0), iso(b.x1, b.y1, b.z0), iso(b.x1, b.y1, b.z1), iso(b.x0, b.y1, b.z1)] });
  }
  if (faces.length === 0) return { faces, viewBox: "0 0 100 100" };
  const xs = faces.flatMap((f) => f.points.map((p) => p[0]));
  const ys = faces.flatMap((f) => f.points.map((p) => p[1]));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const p = pad * Math.max(1, (maxX - minX) / 300);
  return { faces, viewBox: `${minX - p} ${minY - p} ${maxX - minX + 2 * p} ${maxY - minY + 2 * p}` };
}

export const SKILLS: Skill[] = [1, 2, 3, 4, 5];
