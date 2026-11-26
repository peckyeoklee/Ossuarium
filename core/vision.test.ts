import { afterEach, describe, expect, it, vi } from "vitest";
import type { Fixture } from "./pack";
import type { DissectedPart } from "./types";
import { VisionError, fixtureAdapter, toParts, withTimeout, type VisionAdapter } from "./vision";

const part = (id: string, confidence: number): DissectedPart<{ n: number }> => ({
  id,
  category: "body",
  label: id,
  confidence,
  attrs: { n: 1 },
});

const adapter = (dissect: VisionAdapter<string, { n: number }>["dissect"]) => ({ id: "fake", dissect });

afterEach(() => {
  vi.useRealTimers();
});

describe("toParts", () => {
  it("asks for confirmation below 0.6 confidence only", () => {
    expect(toParts([part("a", 0.59), part("b", 0.6), part("c", 1)]).map((p) => p.needsConfirmation)).toEqual([
      true,
      false,
      false,
    ]);
  });
});

describe("withTimeout", () => {
  it("passes the parts through when the adapter answers in time", async () => {
    const wrapped = withTimeout(adapter(async () => [part("a", 1)]), 1000);
    await expect(wrapped.dissect("x")).resolves.toEqual([part("a", 1)]);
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
  it("returns the fixture's parts and is flagged seeded", async () => {
    const fixture: Fixture<{ n: number }, null> = {
      id: "cyclops",
      title: "Cyclops",
      seeded: true,
      parts: [part("body", 0.9), part("eye", 0.4)],
      settings: null,
      minutes: 30,
      skill: 2,
      budget: 10,
    };
    const a = fixtureAdapter(fixture);
    expect(a.seeded).toBe(true);
    await expect(a.dissect(undefined)).resolves.toEqual(fixture.parts);
  });
});
