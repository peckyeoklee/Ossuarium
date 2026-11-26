import { describe, expect, it } from "vitest";
import { solidOf } from "../../packs/papercraft/nets/solids";
import type { Vec3 } from "../../packs/papercraft";
import { gapMm, penetrationMm } from "./solids";

const faces = (spec: Parameters<typeof solidOf>[0], drawn = { w: 10, h: 10 }) => solidOf(spec, drawn).map((f) => f.poly);
const box = faces({ shape: "box", w: 10, h: 10, d: 10 });
const card = faces({ shape: "cutout", outline: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 4 }, { x: 0, y: 4 }] }, { w: 4, h: 4 });
const hex = faces({ shape: "hexprism", width: 10, depth: 6, length: 20, lying: false }, { w: 10, h: 20 });
const pyramid = faces({ shape: "pyramid", base: 10, height: 10 });
const moved = (fs: Vec3[][], x: number, y: number, z: number, k = { x: 1, y: 1, z: 1 }) =>
  fs.map((f) => f.map((p) => ({ x: p.x * k.x + x, y: p.y * k.y + y, z: p.z * k.z + z })));

describe("gapMm, the shortest distance between two folded solids", () => {
  it.each([
    ["face to face", box, moved(box, 12, 0, 0), 2],
    ["edge to edge", box, moved(box, 10.5, 10.5, 0), Math.SQRT1_2],
    ["corner to corner", box, moved(box, 11, 11, 11), Math.sqrt(3)],
    ["a card 3 mm beside a box", box, moved(card, 10, 0, 0), 3],
    ["a card lifted 0.5 mm off a box's front", box, moved(card, 0, 0, 5.5), 0.5],
    ["a hexagon prism 1 mm above a box", box, moved(hex, 0, 16, 0), 1],
    ["a pyramid 4 mm above a box", box, moved(pyramid, 0, 14, 0), 4],
  ])("measures %s", (_, a, b, mm) => {
    expect(gapMm(a, b)).toBeCloseTo(mm, 9);
    expect(gapMm(b, a)).toBeCloseTo(mm, 9);
  });

  it.each([
    ["overlapping boxes", moved(box, 5, 5, 5)],
    ["a box inside a box", moved(box, 0, 0, 0, { x: 0.25, y: 0.25, z: 0.25 })],
    ["boxes crossing with no corner inside the other", moved(box, 0, 0, 0, { x: 3, y: 1 / 3, z: 1 / 3 })],
    ["a card through a box", card],
    ["a card flush on a face", moved(card, 0, 0, 5)],
    ["a pyramid standing on a box", moved(pyramid, 0, 10, 0)],
  ])("is 0 for %s", (_, other) => {
    expect(gapMm(box, other)).toBe(0);
    expect(gapMm(other, box)).toBe(0);
  });
});

describe("penetrationMm, how far two folded solids are pushed into each other", () => {
  it.each([
    ["boxes 3 mm into each other", box, moved(box, 7, 0, 0), 3],
    ["a card pushed 2 mm through a box face", box, moved(card, 0, 0, 3), 2],
    ["a card through the middle of a box", box, moved(card, -2, -2, 0), 5],
    ["boxes face to face", box, moved(box, 10, 0, 0), 0],
    ["boxes apart", box, moved(box, 12, 0, 0), 0],
  ])("measures %s", (_, a, b, mm) => {
    expect(penetrationMm(a, b)).toBeCloseTo(mm, 9);
    expect(penetrationMm(b, a)).toBeCloseTo(mm, 9);
  });
});
