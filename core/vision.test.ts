import { afterEach, describe, expect, it, vi } from "vitest";
import type { Fixture } from "./pack";
import type { Claim, Dissection, DissectedPart, Placement } from "./types";
import {
  assumed,
  checkTree,
  defaultPlacement,
  fixtureAdapter,
  seen,
  stated,
  toParts,
  TreeError,
  VisionError,
  WHOLE,
  withTimeout,
  type VisionAdapter,
} from "./vision";

type Toy = DissectedPart<{ n: number }>;

const shape = {
  id: "toy",
  taxonomy: [
    { id: "body", label: "Body", tiers: ["make"], hints: [] },
    { id: "horn", label: "Horn", tiers: ["make"], hints: [], defaults: { side: "top", copies: { n: 2, mirror: true } } },
  ],
  views: ["front", "side"],
  sides: ["front", "top"],
};

const part = (id: string, parent: string | null, over: Partial<Toy> = {}): Toy => ({
  id,
  category: "body",
  label: id,
  confidence: 1,
  attrs: { n: 1 },
  place: defaultPlacement(shape, "body", WHOLE, seen(parent, 1)),
  ...over,
});

const frame = { view: seen("front", 0.9) };
const tree = (...parts: Toy[]): Dissection<{ n: number }> => ({ frame, parts });
const withPlace = (p: Toy, place: Partial<Placement>): Toy => ({ ...p, place: { ...p.place, ...place } });

const rejection = (d: Dissection<unknown>) => {
  try {
    checkTree(d, shape);
  } catch (e) {
    if (e instanceof TreeError) return { partId: e.partId, problem: e.problem };
    throw e;
  }
  return null;
};

const adapter = (dissect: VisionAdapter<string, { n: number }>["dissect"]) => ({ id: "fake", dissect });

afterEach(() => {
  vi.useRealTimers();
});

describe("toParts", () => {
  it("asks for confirmation below 0.6 confidence only", () => {
    const parts = toParts([part("a", null, { confidence: 0.59 }), part("b", null, { confidence: 0.6 })]);
    expect(parts.map((p) => p.needsConfirmation)).toEqual([true, false]);
  });

  it("asks when the parent, side or copies claim is below 0.6, even if the part itself is sure", () => {
    const unsure = <V,>(v: V): Claim<V> => seen(v, 0.59);
    const base = part("a", null);
    const parts = [
      withPlace(base, { parent: unsure(null) }),
      withPlace(base, { side: unsure("top") }),
      withPlace(base, { copies: unsure({ n: 1, mirror: false }) }),
      withPlace(base, { side: seen("top", 0.6) }),
    ];
    expect(toParts(parts).map((p) => p.needsConfirmation)).toEqual([true, true, true, false]);
  });
});

describe("defaultPlacement", () => {
  it("fills side and copies from the category's defaults as assumed claims", () => {
    const place = defaultPlacement(shape, "horn", WHOLE, seen("body", 0.8));
    expect(place).toMatchObject({ side: assumed("top"), copies: assumed({ n: 2, mirror: true }), layer: 0, twin: null });
    expect(place.side.told).toBe("assumed");
  });

  it("falls back to the pack's first side and one copy", () => {
    const place = defaultPlacement(shape, "body", WHOLE, stated(null));
    expect([place.side.value, place.copies.value]).toEqual(["front", { n: 1, mirror: false }]);
  });
});

describe("checkTree", () => {
  it("accepts one root with every parent present, and an empty dissection", () => {
    expect(rejection(tree(part("body", null), part("head", "body"), part("eye", "head")))).toBeNull();
    expect(rejection(tree())).toBeNull();
  });

  it("names the second root", () => {
    expect(rejection(tree(part("a", null), part("b", "a"), part("c", null)))).toEqual({ partId: "c", problem: "root" });
  });

  it("names a part on a cycle, even when a root exists elsewhere", () => {
    expect(rejection(tree(part("root", null), part("x", "y"), part("y", "x")))).toEqual({ partId: "x", problem: "cycle" });
    expect(rejection(tree(part("self", "self")))).toEqual({ partId: "self", problem: "cycle" });
  });

  it("names a part whose parent does not exist", () => {
    expect(rejection(tree(part("a", null), part("b", "ghost")))).toEqual({ partId: "b", problem: "parent" });
  });

  it("names duplicate ids and categories outside the taxonomy", () => {
    expect(rejection(tree(part("a", null), part("a", "a")))).toEqual({ partId: "a", problem: "duplicate" });
    expect(rejection(tree(part("a", null, { category: "tail" })))).toEqual({ partId: "a", problem: "category" });
  });

  it("names a part with a side, copies or confidence the pack does not allow", () => {
    const root = part("r", null);
    const bad = (place: Partial<Placement>) => rejection(tree(root, withPlace(part("a", "r"), place)));
    expect(bad({ side: seen("under", 1) })).toEqual({ partId: "a", problem: "claim" });
    expect(bad({ copies: seen({ n: 0, mirror: false }, 1) })).toEqual({ partId: "a", problem: "claim" });
    expect(bad({ parent: seen("r", 1.5) })).toEqual({ partId: "a", problem: "claim" });
  });

  it("rejects a view the pack does not have, naming no part", () => {
    expect(rejection({ frame: { view: seen("top", 1) }, parts: [] })).toEqual({ partId: null, problem: "claim" });
  });

  it("requires mirror twins to name each other", () => {
    const r = part("r", null);
    expect(rejection(tree(r, withPlace(part("a", "r"), { twin: "b" }), withPlace(part("b", "r"), { twin: "a" })))).toBeNull();
    expect(rejection(tree(r, withPlace(part("a", "r"), { twin: "b" }), part("b", "r")))).toEqual({ partId: "a", problem: "twin" });
    expect(rejection(tree(r, withPlace(part("a", "r"), { twin: "a" })))).toEqual({ partId: "a", problem: "twin" });
  });
});

describe("withTimeout", () => {
  const one = tree(part("a", null));

  it("passes the dissection through when the adapter answers in time", async () => {
    const wrapped = withTimeout(adapter(async () => one), 1000);
    await expect(wrapped.dissect("x")).resolves.toEqual(one);
    expect(wrapped.id).toBe("fake");
  });

  it("rejects with a timeout VisionError after 15 seconds by default", async () => {
    vi.useFakeTimers();
    let error: unknown = "pending";
    withTimeout(adapter(() => new Promise(() => {})))
      .dissect("x")
      .catch((e: unknown) => (error = e));
    await vi.advanceTimersByTimeAsync(14_999);
    expect(error).toBe("pending");
    await vi.advanceTimersByTimeAsync(1);
    expect(error).toBeInstanceOf(VisionError);
    expect(error).toMatchObject({ kind: "timeout" });
  });

  it("turns an adapter failure into a failed VisionError that keeps the cause", async () => {
    const cause = new Error("model down");
    const error = await withTimeout(
      adapter(async () => {
        throw cause;
      }),
    )
      .dissect("x")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(VisionError);
    expect(error).toMatchObject({ kind: "failed", cause });
  });

  it("treats a synchronous throw as a failure too", async () => {
    const error = await withTimeout(
      adapter(() => {
        throw new Error("bad input");
      }),
    )
      .dissect("x")
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ kind: "failed" });
  });
});

describe("fixtureAdapter", () => {
  it("returns the fixture's frame and parts and is flagged seeded", async () => {
    const fixture: Fixture<{ n: number }, null> = {
      id: "cyclops",
      title: "Cyclops",
      seeded: true,
      frame,
      parts: [part("body", null), part("eye", "body", { confidence: 0.4 })],
      settings: null,
      minutes: 30,
      skill: 2,
      budget: 10,
    };
    const a = fixtureAdapter(fixture);
    expect(a.seeded).toBe(true);
    await expect(a.dissect(undefined)).resolves.toEqual({ frame, parts: fixture.parts });
  });
});
