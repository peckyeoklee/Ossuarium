import { describe, expect, it } from "vitest";
import { formatDollars, type Option, type Part, type Solid } from "../../../core/types";
import { dollarsToCents, isoFaces, statusOf, treeOrder } from "./lib";

const part = (id: string, parent: string | null): Part => ({ id, category: "x", label: id, confidence: 1, parent, copies: 1, needsConfirm: false });
const opt = (o: Partial<Option>): Option => ({ id: "o", partId: "p", kind: "purchase", tier: "kit", skill: 1, cost: 500, ...o });

describe("dollarsToCents", () => {
  it.each([
    ["24.5", 2450],
    ["$3", 300],
    [" 0.07 ", 7],
    ["10.", 1000],
  ])("%s gives %d cents", (t, c) => expect(dollarsToCents(t)).toBe(c));
  it.each(["", "abc", "1.234", "-2", "1,50"])("%s is rejected", (t) => expect(dollarsToCents(t)).toBeNull());
});

describe("statusOf", () => {
  it("names each kind of result in plain words", () => {
    expect(statusOf(undefined, formatDollars).tone).toBe("wait");
    expect(statusOf({ partId: "p", status: "needsConfirm" }, formatDollars).badge).toBe("Confirm?");
    expect(statusOf({ partId: "p", status: "blocked", lowestSkillNeeded: 4, excluded: [] }, formatDollars).detail).toContain("4");
    expect(statusOf({ partId: "p", status: "notFree", gapCents: 349, excluded: [] }, formatDollars).detail).toContain("$3.49");
    expect(statusOf({ partId: "p", status: "chosen", option: opt({}), excluded: [] }, formatDollars)).toMatchObject({ tone: "buy", cents: 500 });
    expect(statusOf({ partId: "p", status: "chosen", option: opt({ kind: "recipe" }), excluded: [] }, formatDollars).tone).toBe("make");
    expect(statusOf({ partId: "p", status: "chosen", option: opt({ kind: "free", tier: "own", cost: 0 }), excluded: [] }, formatDollars).tone).toBe("own");
    const covered = statusOf({ partId: "p", status: "chosen", option: opt({}), excluded: [], coveredBy: "b" }, formatDollars, () => "Body");
    expect(covered).toMatchObject({ tone: "covered", detail: "Comes with Body", cents: 0 });
  });
});

describe("treeOrder", () => {
  it("puts parents before children with depth", () => {
    const out = treeOrder([part("c", "b"), part("a", null), part("b", "a"), part("d", "a")]);
    expect(out.map((x) => `${x.part.id}${x.depth}`)).toEqual(["a0", "b1", "c2", "d1"]);
  });
  it("treats a missing parent as a root and never loops", () => {
    expect(treeOrder([part("x", "gone")]).map((x) => x.depth)).toEqual([0]);
  });
});

describe("isoFaces", () => {
  it("draws three faces per solid, far to near", () => {
    const s = (id: string, c: [number, number, number]): Solid => ({ partId: id, copy: 0, center: c, size: [10, 10, 10] });
    const { faces, viewBox } = isoFaces([s("near", [50, 0, 50]), s("far", [0, 0, 0])]);
    expect(faces).toHaveLength(6);
    expect(faces[0]!.partId).toBe("far");
    expect(viewBox.split(" ").map(Number).every(Number.isFinite)).toBe(true);
  });
  it("gives a safe view for no solids", () => expect(isoFaces([]).faces).toEqual([]));
});
