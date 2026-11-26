import type { Stroke, Tool } from "../../packs/papercraft";

/** The app's drawing paper, in the canvas's own units. */
export const PAPER = { width: 600, height: 800 };

type Pt = [number, number];

/** `end` > 0 runs past the start by that many px, < 0 stops short of it; left out, the hand picks one. */
export interface Style {
  wobble?: number;
  end?: number;
}

const STEP = 5;
const TAU = 2 * Math.PI;

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function resample(path: readonly Pt[]): Pt[] {
  const out: Pt[] = [path[0]!];
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1]!;
    const [bx, by] = path[i]!;
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / STEP));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}

function trimEnd(path: Pt[], px: number): Pt[] {
  const out = [...path];
  let left = px;
  while (out.length > 2 && left > 0) {
    const [ax, ay] = out[out.length - 2]!;
    const [bx, by] = out[out.length - 1]!;
    left -= Math.hypot(bx - ax, by - ay);
    out.pop();
  }
  return out;
}

/**
 * A child's hand, seeded so every run draws the same strokes: lines wander slowly off course, shake a
 * little, and closed shapes either overshoot their start or stop short of it.
 */
export function hand(seed: number, wobble = 4) {
  const rnd = mulberry32(seed);
  const between = (a: number, b: number) => a + (b - a) * rnd();

  function ink(tool: Tool, path: readonly Pt[], amount: number): Stroke {
    const pts = resample(path);
    const waves = [0, 1, 2, 3].map(() => ({ f: between(0.008, 0.03), p: between(0, TAU) }));
    let s = 0;
    const points = pts.map(([x, y], i) => {
      if (i > 0) s += Math.hypot(x - pts[i - 1]![0], y - pts[i - 1]![1]);
      const dx = amount * (0.7 * Math.sin(waves[0]!.f * s + waves[0]!.p) + 0.3 * Math.sin(3 * waves[1]!.f * s + waves[1]!.p));
      const dy = amount * (0.7 * Math.sin(waves[2]!.f * s + waves[2]!.p) + 0.3 * Math.sin(3 * waves[3]!.f * s + waves[3]!.p));
      const shake = () => between(-0.6, 0.6);
      return { x: Math.round((x + dx + shake()) * 10) / 10, y: Math.round((y + dy + shake()) * 10) / 10 };
    });
    return { tool, points };
  }

  function closed(tool: Tool, ring: readonly Pt[], style: Style = {}): Stroke {
    const end = style.end ?? (rnd() < 0.5 ? between(8, 25) : -between(6, 22));
    const path = resample([...ring, ring[0]!]);
    if (end < 0) return ink(tool, trimEnd(path, -end), style.wobble ?? wobble);
    const extra = resample([ring[0]!, ring[1 % ring.length]!]);
    const over = trimEnd(extra, Math.max(0, pathLength(extra) - end));
    return ink(tool, [...path, ...over.slice(1)], style.wobble ?? wobble);
  }

  const jiggle = ([x, y]: Pt, by: number): Pt => [x + between(-by, by), y + between(-by, by)];

  return {
    /** A closed outline through the given corners, each corner placed a little off. */
    loop: (tool: Tool, corners: Pt[], style?: Style) => closed(tool, corners.map((c) => jiggle(c, 4)), style),
    rect: (tool: Tool, x: number, y: number, w: number, h: number, style?: Style) =>
      closed(tool, ([[x, y], [x + w, y], [x + w, y + h], [x, y + h]] as Pt[]).map((c) => jiggle(c, 4)), style),
    oval(tool: Tool, cx: number, cy: number, rx: number, ry: number, style?: Style): Stroke {
      const start = between(0, TAU);
      const n = Math.max(12, Math.round((TAU * Math.max(rx, ry)) / 8));
      const ring = Array.from({ length: n }, (_, i): Pt => [cx + rx * Math.cos(start + (i / n) * TAU), cy + ry * Math.sin(start + (i / n) * TAU)]);
      return closed(tool, ring, style);
    },
    line: (tool: Tool, points: Pt[], style?: Style) => ink(tool, points.map((c) => jiggle(c, 2)), style?.wobble ?? wobble / 2),
    /** Back-and-forth colouring-in that fills an oval, as one stroke. */
    scribble(tool: Tool, cx: number, cy: number, rx: number, ry: number, rows: number): Stroke {
      const zigzag = Array.from({ length: rows }, (_, i): Pt => {
        const y = cy - ry + (2 * ry * (i + 0.5)) / rows;
        const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) * between(0.85, 1.08);
        return [cx + (i % 2 === 0 ? -half : half), y];
      });
      return ink(tool, zigzag, wobble / 2);
    },
    /** A small pen circle for an eye. */
    dot: (cx: number, cy: number, r: number) => closed("pen", Array.from({ length: 10 }, (_, i): Pt => [cx + r * Math.cos((i / 10) * TAU), cy + r * Math.sin((i / 10) * TAU)]), { end: 3, wobble: 0.5 }),
  };
}

function pathLength(path: readonly Pt[]): number {
  return path.slice(1).reduce((s, [x, y], i) => s + Math.hypot(x - path[i]![0], y - path[i]![1]), 0);
}

/** The child lifts the crayon partway: one stroke becomes two, the second starting where the first stopped. */
export function lift(stroke: Stroke, at = 0.5): Stroke[] {
  const k = Math.max(2, Math.min(stroke.points.length - 2, Math.round(stroke.points.length * at)));
  return [
    { tool: stroke.tool, points: stroke.points.slice(0, k) },
    { tool: stroke.tool, points: stroke.points.slice(k - 1) },
  ];
}
