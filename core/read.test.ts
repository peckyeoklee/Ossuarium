import { describe, expect, it } from "vitest";
import { confirmAllReader, read, ReadError, replayReader } from "./vision";
import { part } from "./conformance/__fixtures__/mini-pack";

describe("read", () => {
  it("read-returns-parts", async () => {
    const r = await read(async () => ({ parts: [part("a", null, 0.9), part("b", "a", 0.3)] }), "pic");
    expect(r.parts.map((p) => [p.id, p.confidence, p.needsConfirm])).toEqual([["a", 0.9, false], ["b", 0.3, true]]);
  });

  it("read-failure-is-error", async () => {
    await expect(read(async () => { throw new Error("boom"); }, "pic")).rejects.toThrow(ReadError);
    await expect(read(() => new Promise(() => {}), "pic", 10)).rejects.toMatchObject({ kind: "timeout" });
    await expect(read(async () => ({ parts: [{ ...part("a"), confidence: 2 }] }), "pic")).rejects.toThrow(/confidence/);
  });

  it("replay-is-labelled", async () => {
    expect((await read(replayReader([part("a")]), "pic")).label).toBe("replayed");
  });

  it("default-reader-confirms-all", async () => {
    const r = await read(confirmAllReader, [part("a", null, 1), part("b", "a", 1)]);
    expect(r.parts.every((p) => p.needsConfirm)).toBe(true);
  });
});
