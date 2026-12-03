import { describe, expect, it } from "vitest";
import { read, ReadError } from "../vision";
import { aiReader, buildPrompt } from "./ai";

const PIC = "data:image/png;base64,AAAA";
const good = {
  parts: [
    { id: "base", category: "base", label: "Base", confidence: 0.9, parent: null, copies: 1 },
    { id: "post", category: "post", label: "Post", confidence: 0.6, parent: "base", copies: 2 },
    { id: "hook", category: "hook", label: "Hook", confidence: 0.4, parent: "base" },
  ],
};
const readWith = (answer: unknown) => read(aiReader({ transport: async () => answer, prompt: "p", categories: ["base", "post", "hook"] }), PIC);

describe("aiReader", () => {
  it("reads a good tree, applies the 0.6 rule, and never says replayed", async () => {
    const r = await readWith(good);
    expect(r.parts.map((p) => [p.id, p.needsConfirm])).toEqual([["base", false], ["post", false], ["hook", true]]);
    expect(r.parts[2]!.copies).toBe(1);
    expect(r.label).toBeUndefined();
  });
  it("accepts JSON text in a code fence", async () => {
    expect((await readWith("```json\n" + JSON.stringify(good) + "\n```")).parts).toHaveLength(3);
  });
  it("sends the picture and prompt to the transport", async () => {
    let seen: unknown;
    await read(aiReader({ transport: async (q) => ((seen = q), good), prompt: "the prompt" }), PIC);
    expect(seen).toEqual({ picture: PIC, prompt: "the prompt" });
  });
  it("rejects two roots with a ReadError", async () => {
    const two = { parts: [good.parts[0], { ...good.parts[1], parent: null }] };
    await expect(readWith(two)).rejects.toMatchObject({ name: "ReadError", message: expect.stringContaining("try again or use a sample") });
  });
  it("clamps confidence to 0..1 and rejects a non-number", async () => {
    const r = await readWith({ parts: [{ ...good.parts[0], confidence: 7 }, { ...good.parts[1], confidence: -2 }] });
    expect(r.parts.map((p) => p.confidence)).toEqual([1, 0]);
    await expect(readWith({ parts: [{ ...good.parts[0], confidence: "high" }] })).rejects.toBeInstanceOf(ReadError);
  });
  it("rejects garbage, empty, unknown category, bad copies and a transport failure", async () => {
    await expect(readWith("not json at all")).rejects.toBeInstanceOf(ReadError);
    await expect(readWith({ nope: 1 })).rejects.toBeInstanceOf(ReadError);
    await expect(readWith({ parts: [] })).rejects.toBeInstanceOf(ReadError);
    await expect(readWith({ parts: [{ ...good.parts[0], category: "wheel" }] })).rejects.toBeInstanceOf(ReadError);
    await expect(readWith({ parts: [{ ...good.parts[0], copies: 0 }] })).rejects.toBeInstanceOf(ReadError);
    const down = aiReader({ transport: async () => Promise.reject(new Error("offline")), prompt: "p" });
    await expect(read(down, PIC)).rejects.toBeInstanceOf(ReadError);
    await expect(read(aiReader({ transport: async () => good, prompt: "p" }), "not a data url")).rejects.toBeInstanceOf(ReadError);
  });
  it("builds a prompt with categories and priors", () => {
    const p = buildPrompt({ name: "Birdhouse", categories: { base: { label: "Base" }, glue: { label: "Glue" } }, shapes: { base: { w: 1, h: 2, d: 3 }, glue: null } });
    expect(p).toContain("- base: Base. Box prior (relative w x h x d): 1 x 2 x 3");
    expect(p).toContain("no solid");
    expect(p).toContain("exactly one part has parent null");
  });
});
