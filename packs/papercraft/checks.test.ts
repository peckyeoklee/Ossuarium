import { describe, expect, it } from "vitest";
import { attaches, closes, fitsSheet, overlapFree } from "./checks";
import { vec } from "./geometry";
import { buildNet } from "./nets";
import type { Net } from "./types";

const box = (): Net => buildNet("head-1", { shape: "box", w: 40, h: 30, d: 25 }, 10);

describe("closes", () => {
  it("fails when a cut 3D edge has no tab", () => {
    const net = box();
    expect(closes({ ...net, tabs: net.tabs.slice(1) })).toBe(false);
  });

  it("fails when a cut 3D edge has a tab on both sides", () => {
    const net = box();
    const [first] = net.tabs;
    expect(closes({ ...net, tabs: [...net.tabs, { ...first!, poly: [...first!.poly].reverse() }] })).toBe(false);
  });

  it("fails when a face side belongs to no 3D edge", () => {
    const net = box();
    const dropped = net.edges.find((e) => e.kind === "cut")!;
    expect(closes({ ...net, edges: net.edges.filter((e) => e !== dropped) })).toBe(false);
  });

  it("fails when a closed shape has an edge with no 3D edge id", () => {
    const net = box();
    expect(closes({ ...net, edges: net.edges.map((e, i) => (i === 0 ? { a: e.a, b: e.b, kind: e.kind } : e)) })).toBe(false);
  });
});

describe("overlapFree", () => {
  it("fails when a tab is moved on top of a face", () => {
    const net = box();
    const front = net.faces.find((f) => f.front)!;
    const [x, y] = [front.poly[0]!.x + 5, front.poly[0]!.y + 5];
    const tab = { ...net.tabs[0]!, poly: [vec(x, y), vec(x + 10, y), vec(x + 10, y + 5), vec(x, y + 5)] };
    expect(overlapFree({ ...net, tabs: [tab, ...net.tabs.slice(1)] })).toBe(false);
  });
});

describe("fitsSheet", () => {
  it("accepts a net that fits 190 x 277 either way round, and rejects one that fits neither", () => {
    expect(fitsSheet({ ...box(), bbox: { w: 190, h: 277 } })).toBe(true);
    expect(fitsSheet({ ...box(), bbox: { w: 277, h: 190 } })).toBe(true);
    expect(fitsSheet({ ...box(), bbox: { w: 200, h: 200 } })).toBe(false);
  });
});

describe("attaches", () => {
  it("fails when the attach face is not in the net", () => {
    expect(attaches({ ...box(), attach: { join: "nowhere", label: "glue to monster" } })).toBe(false);
  });
});
