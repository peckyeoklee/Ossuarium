import { describe, expect, it } from "vitest";
import type { Part } from "../../../core/types";
import { frontBoxes, parseBudget, parseMakes, treeOrder } from "./lib";

describe("parseBudget", () => {
  it("treats blank as no limit and 0 as free only", () => {
    expect(parseBudget("")).toBeUndefined();
    expect(parseBudget("0")).toBe(0);
    expect(parseBudget("$24.5")).toBe(2450);
    expect(parseBudget("abc")).toBe("bad");
    expect(parseBudget("-3")).toBe("bad");
  });
});

describe("parseMakes", () => {
  it("parses whole numbers only", () => {
    expect(parseMakes(" ")).toBeUndefined();
    expect(parseMakes("2")).toBe(2);
    expect(parseMakes("1.5")).toBe("bad");
  });
});

const part = (id: string, parent: string | null): Part => ({ id, category: "c", label: id, confidence: 1, parent, copies: 1, needsConfirm: false });

describe("treeOrder", () => {
  it("puts parents before children", () => {
    const o = treeOrder([part("b", "a"), part("a", null), part("c", "b")]);
    expect(o.map((x) => [x.part.id, x.depth])).toEqual([["a", 0], ["b", 1], ["c", 2]]);
  });
});

describe("frontBoxes", () => {
  it("fits boxes in the frame with y measured down", () => {
    const [low, high] = frontBoxes(
      [
        { partId: "low", copy: 0, center: [50, 5, 0], size: [100, 10, 10] },
        { partId: "high", copy: 0, center: [50, 55, 0], size: [20, 90, 10] },
      ],
      100,
      100,
    );
    expect(low).toMatchObject({ x: 0, y: 90, w: 100, h: 10 });
    expect(high!.y).toBe(0);
  });
});
