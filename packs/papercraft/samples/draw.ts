import { vec, type Vec2 } from "../geometry";
import type { Stroke, Tool } from "../types";

const round1 = (n: number) => Math.round(n * 10) / 10;
const at = (x: number, y: number) => vec(round1(x), round1(y));

export const closed = (tool: Tool, points: [number, number][]): Stroke => ({
  tool,
  points: [...points, points[0]!].map(([x, y]) => at(x, y)),
});

export const open = (tool: Tool, points: [number, number][]): Stroke => ({ tool, points: points.map(([x, y]) => at(x, y)) });

export function ellipse(tool: Tool, cx: number, cy: number, rx: number, ry: number, steps = 32): Stroke {
  const points: Vec2[] = Array.from({ length: steps + 1 }, (_, i) => {
    const t = (i / steps) * 2 * Math.PI;
    return at(cx + rx * Math.cos(t), cy + ry * Math.sin(t));
  });
  return { tool, points };
}

export const box = (tool: Tool, x: number, y: number, w: number, h: number): Stroke =>
  closed(tool, [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
