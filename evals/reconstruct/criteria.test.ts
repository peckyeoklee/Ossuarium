import { describe, expect, it } from "vitest";
import { solidOf } from "../../packs/papercraft/nets/solids";
import type { Drawing, PartTool, Vec3 } from "../../packs/papercraft";
import { criteria } from "./criteria";
import { drawnOf } from "./drawn";
import { extent, gapMm } from "./solids";
import type { Expect, RunFacts, SolidFact } from "./types";

// A monster drawn 100 px tall, so 1 px is 1 mm at 10 cm: a 40 x 50 body, an oval head on top and two
// 12 x 30 legs underneath, with one pen line on the head. Model x is drawing x - 50, model y is 100 - drawing y.
type P = [number, number];
const loop = (ps: P[]) => [...ps, ps[0]!].map(([x, y]) => ({ x, y }));
const rect = (x: number, y: number, w: number, h: number) => loop([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const oval = (cx: number, cy: number, rx: number, ry: number) =>
  loop(Array.from({ length: 32 }, (_, i): P => [cx + rx * Math.cos((i / 32) * 2 * Math.PI), cy + ry * Math.sin((i / 32) * 2 * Math.PI)]));

const drawing: Drawing = {
  width: 100,
  height: 100,
  strokes: [
    { tool: "body", points: rect(30, 20, 40, 50) },
    { tool: "head", points: oval(50, 10, 15, 10) },
    { tool: "leg", points: rect(33, 70, 12, 30) },
    { tool: "leg", points: rect(55, 70, 12, 30) },
    { tool: "pen", points: [{ x: 45, y: 10 }, { x: 55, y: 10 }] },
  ],
};

const front: Expect = {
  view: "front",
  drawn: { body: 1, head: 1, leg: 2 },
  solids: { body: 1, head: 1, leg: 2 },
  attach: [],
  leftToRight: [["leg", "leg"]],
  twins: [{ category: "leg", pairs: 1 }],
  drawnAs: { body: "rect", head: "oval", leg: "rect" },
  art: [{ on: "head", strokes: 1 }],
  note: "",
};

type Faces = Vec3[][];

/** A prism of `section` (counter-clockwise in x, y) from z = -depth/2 to depth/2, built like the pack's. */
function prism(section: P[], depth: number): Faces {
  const near = section.map(([x, y]) => ({ x, y, z: depth / 2 }));
  const far = section.map(([x, y]) => ({ x, y, z: -depth / 2 }));
  const walls = section.map((_, i) => {
    const j = (i + 1) % section.length;
    return [far[i]!, far[j]!, near[j]!, near[i]!];
  });
  return [near, [...far].reverse(), ...walls];
}
const boxAt = (cx: number, cy: number, w: number, h: number, d: number) =>
  prism([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], d);
const hexHead = prism([[15, 90], [7.5, 100], [-7.5, 100], [-15, 90], [-7.5, 80], [7.5, 80]], 20);
const moved = (faces: Faces, by: Partial<Vec3>) => faces.map((f) => f.map((p) => ({ x: p.x + (by.x ?? 0), y: p.y + (by.y ?? 0), z: p.z + (by.z ?? 0) })));
const card = (outline: P[]): Faces => {
  const flat = outline.map(([x, y]) => ({ x, y, z: 0 }));
  return [[...flat].reverse(), flat];
};

interface Piece {
  id: string;
  category: PartTool;
  faces: Faces;
  option?: string;
  art?: number;
  artFace?: number;
}

const BOXES: Record<string, { x: number; y: number; w: number; h: number }> = {
  "body-1": { x: 30, y: 20, w: 40, h: 50 },
  "head-1": { x: 35, y: 0, w: 30, h: 20 },
  "leg-1": { x: 33, y: 70, w: 12, h: 30 },
  "leg-2": { x: 55, y: 70, w: 12, h: 30 },
  "tail-1": { x: 70, y: 40, w: 20, h: 10 },
};

const good: Piece[] = [
  { id: "body-1", category: "body", faces: boxAt(0, 55, 40, 50, 24) },
  { id: "head-1", category: "head", faces: hexHead, option: "hexprism", art: 1 },
  { id: "leg-1", category: "leg", faces: boxAt(-11, 15, 12, 30, 12) },
  { id: "leg-2", category: "leg", faces: boxAt(11, 15, 12, 30, 12) },
];

function runOf(pieces: Piece[], over: Partial<RunFacts> = {}): RunFacts {
  const solids: SolidFact[] = pieces.map((p) => ({
    id: p.id,
    partId: p.id,
    category: p.category,
    label: p.id,
    option: p.option ?? "box",
    shape: "box",
    ...extent(p.faces),
    artStrokes: p.art ?? 0,
    artFace: p.art ? (p.artFace ?? 0) : null,
    faces: p.faces,
  }));
  return {
    settings: { ageBand: 2, heightCm: 10, sheetLimit: 4 },
    lesson: 40,
    stage: "planned",
    reasons: [],
    view: { value: "front", told: "stated", confidence: 1 },
    verdict: { ok: true, headline: "Glues together", reasons: [] },
    parts: pieces.map((p) => ({
      id: p.id,
      category: p.category,
      label: p.id,
      confidence: 1,
      unsure: false,
      parent: p.category === "body" ? null : "body-1",
      side: "top",
      hint: "blocky",
      box: BOXES[p.id]!,
      artStrokes: p.art ?? 0,
    })),
    chosen: [],
    joints: pieces.filter((p) => p.category !== "body").map((p) => ({ childId: p.id, parentId: "body-1", side: "top" })),
    lost: [],
    solids,
    contacts: solids.flatMap((a, i) => solids.slice(i + 1).map((b) => ({ a: a.id, b: b.id, mm: gapMm(a.faces, b.faces) }))),
    ...over,
  };
}

const swap = (id: string, change: Partial<Piece>) => good.map((p) => (p.id === id ? { ...p, ...change } : p));
const check = (id: string, run: RunFacts, want: Expect = front) => {
  const k = criteria.find((c) => c.id === id)!;
  return k.check(run, want, drawnOf(drawing, want));
};

const NEW = ["forced", "joined", "buried", "twins", "axis", "silhouette", "height", "stands", "depth", "shapes", "art"];

describe("Requirement 9.8 checks on a hand-built model", () => {
  it.each(NEW)("%s passes the model a modeller would build", (id) => {
    expect(check(id, runOf(good))).toMatchObject({ pass: true });
  });

  it.each(NEW)("%s fails when there is no model", (id) => {
    expect(check(id, runOf([], { stage: "infeasible", reasons: ["no option for Body"] }))).toMatchObject({ pass: false });
  });

  it.each<[string, string, RunFacts, Expect?]>([
    ["forced", "a part every option was ruled out for", runOf(good, { lost: [{ partId: "leg-2", forced: true }] })],
    ["joined", "a leg hanging 3 mm under the body", runOf(swap("leg-1", { faces: moved(good[2]!.faces, { y: -3 }) }))],
    ["buried", "the head sunk 5 mm into the body", runOf(swap("head-1", { faces: moved(hexHead, { y: -5 }) }))],
    ["buried", "an eye card inside the body", runOf([...good, { id: "eye-1", category: "eye", faces: card([[-3, 52], [3, 52], [3, 58], [-3, 58]]) }])],
    ["twins", "one leg wider than its twin", runOf(swap("leg-2", { faces: boxAt(11, 15, 15, 30, 12) }))],
    ["twins", "twin legs built two ways", runOf(swap("leg-2", { option: "hexprism" }))],
    ["axis", "legs lying across instead of standing", runOf(good.map((p) => (p.category === "leg" ? { ...p, faces: boxAt(p.id === "leg-1" ? -11 : 11, 6, 30, 12, 12) } : p)))],
    ["axis", "a leg built as a cube", runOf(swap("leg-1", { faces: boxAt(-11, 24, 12, 12, 12) }))],
    ["silhouette", "a body two and a half times too wide", runOf(swap("body-1", { faces: boxAt(0, 55, 100, 50, 24) }))],
    ["height", "a 100 mm model for a 15 cm setting", runOf(good, { settings: { ageBand: 2, heightCm: 15, sheetLimit: 4 } })],
    ["stands", "flat card legs", runOf(good.map((p) => (p.category === "leg" ? { ...p, faces: moved(card([[-6, 0], [6, 0], [6, 30], [-6, 30]]), { x: p.id === "leg-1" ? -11 : 11 }) } : p)))],
    ["depth", "a tail in front of the body", runOf([...good, { id: "tail-1", category: "tail", faces: moved(boxAt(25, 55, 20, 10, 6), { z: 15 }) }]), { ...front, depth: [{ part: "tail", side: "back" }] }],
    ["shapes", "rectangle legs built as pyramids", runOf(good.map((p) => (p.category === "leg" ? { ...p, faces: moved(solidOf({ shape: "pyramid", base: 12, height: 30 }, { w: 12, h: 30 }).map((f) => f.poly), { x: p.id === "leg-1" ? -11 : 11, y: 15 }) } : p)))],
    ["shapes", "an oval head built as a box", runOf(swap("head-1", { faces: boxAt(0, 90, 30, 20, 20) }))],
    ["shapes", "an oval head cut as a triangle card", runOf(swap("head-1", { faces: card([[-15, 80], [15, 80], [0, 100]]) }))],
    ["art", "the pen line printed on the body", runOf(good.map((p) => ({ ...p, art: p.category === "body" ? 1 : 0 })))],
    ["art", "the pen line on the head's back", runOf(swap("head-1", { artFace: 1 }))],
  ])("%s fails for %s", (id, _, run, want) => {
    expect(check(id, run, want)).toMatchObject({ pass: false });
  });

  it("forced also says when the verdict calls a forced loss ok", () => {
    expect(check("forced", runOf(good, { lost: [{ partId: "leg-2", forced: true }] })).detail).toContain("verdict still says ok");
  });

  it("depth passes a tail glued behind the body", () => {
    const run = runOf([...good, { id: "tail-1", category: "tail", faces: moved(boxAt(25, 55, 20, 10, 6), { z: -15 }) }]);
    expect(check("depth", run, { ...front, depth: [{ part: "tail", side: "back" }] })).toMatchObject({ pass: true });
  });

  it("stands passes a body standing on its own deep bottom", () => {
    expect(check("stands", runOf(good.filter((p) => p.category !== "leg")))).toMatchObject({ pass: true });
  });

  describe("in a side view", () => {
    const side: Expect = { ...front, view: "side" };
    const copies = (dz: number) => good.map((p) => (p.category === "leg" ? { ...p, faces: moved(p.faces, { z: p.id === "leg-1" ? dz : -dz }) } : p));
    it("depth passes near and far copies mirrored across the body's depth", () => {
      expect(check("depth", runOf(copies(6)), side)).toMatchObject({ pass: true });
      expect(check("twins", runOf(copies(6)), side)).toMatchObject({ pass: true });
    });
    it("depth fails copies that sit side by side at one depth", () => {
      expect(check("depth", runOf(copies(0)), side)).toMatchObject({ pass: false });
    });
    it("depth fails copies pushed unevenly off the body's middle", () => {
      const uneven = copies(6).map((p) => (p.id === "leg-2" ? { ...p, faces: moved(p.faces, { z: 3 }) } : p));
      expect(check("depth", runOf(uneven), side)).toMatchObject({ pass: false });
    });
  });
});
