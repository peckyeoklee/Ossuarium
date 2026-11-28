import { describe, expect, it } from "vitest";
import costume from "../../packs/costume";
import { checkTree } from "../vision";
import { aiReader, buildRequest, parseReading, readingSchema } from "./ai";

const attrs = () => ({ item: "", owned: "no" as const });
const part = (id: string, category: string, parent: string | null, side = "front") => ({
  id, category, label: id, confidence: 0.9, parent, side, copies: 1, box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
});
const answer = (parts: unknown[], view = "front") => JSON.stringify({ view, viewConfidence: 0.9, parts });

describe("AI reader", () => {
  it("derives its schema from the pack's vocabulary", () => {
    const s = JSON.stringify(readingSchema(costume));
    for (const c of costume.taxonomy) expect(s).toContain(`"${c.id}"`);
    for (const side of costume.sides) expect(s).toContain(`"${side}"`);
  });

  it("puts the pack's instructions and categories in the request", () => {
    const r = buildRequest(costume, "Read the costume.", { mediaType: "image/jpeg", base64: "AA==" });
    expect(r.prompt).toContain("Read the costume.");
    expect(r.prompt).toContain("headwear");
  });

  it("parses a good answer, even inside a code fence, into one valid tree", () => {
    const text = "```json\n" + answer([part("dress", "top", null), part("hat", "headwear", "dress", "top")]) + "\n```";
    const { dissection, dropped } = parseReading(costume, text, attrs);
    expect(dropped).toEqual([]);
    expect(() => checkTree(dissection, costume)).not.toThrow();
    expect(dissection.parts.find((p) => p.id === "hat")!.place.parent.value).toBe("dress");
  });

  it("drops unknown categories and sides with a reason, never passes them on", () => {
    const { dissection, dropped } = parseReading(costume, answer([part("dress", "top", null), part("x", "spaceship", "dress"), part("hat", "headwear", "dress", "upward")]), attrs);
    expect(dissection.parts.map((p) => p.category)).toEqual(["top", "headwear"]);
    expect(dropped.join(" ")).toMatch(/spaceship/);
    expect(dropped.join(" ")).toMatch(/upward/);
    expect(dissection.parts[1]!.place.side.confidence).toBeLessThan(0.6);
  });

  it("repairs missing parents, extra roots and cycles onto one root, at low confidence", () => {
    const { dissection, dropped } = parseReading(
      costume,
      answer([part("dress", "top", null), part("cape", "outer", null), part("a", "accessory", "b"), part("b", "accessory", "a"), part("boots", "footwear", "ghost")]),
      attrs,
    );
    expect(() => checkTree(dissection, costume)).not.toThrow();
    expect(dropped.length).toBeGreaterThanOrEqual(3);
    const repaired = dissection.parts.filter((p) => p.place.parent.confidence < 0.6).map((p) => p.id);
    expect(repaired).toEqual(expect.arrayContaining(["cape", "boots"]));
  });

  it("treats a malformed answer as a failed reader, not an empty picture", () => {
    expect(() => parseReading(costume, "I can't see a costume here.", attrs)).toThrow(/JSON/);
    expect(() => parseReading(costume, answer([part("x", "spaceship", null)]), attrs)).toThrow(/no part/);
  });

  it("sends the request through the injected call", async () => {
    const seen: string[] = [];
    const reader = aiReader({
      pack: costume,
      instructions: "Read it.",
      toAttrs: attrs,
      call: async (r) => (seen.push(r.prompt), answer([part("dress", "top", null)])),
    });
    const d = await reader.dissect({ mediaType: "image/jpeg", base64: "AA==" });
    expect(seen).toHaveLength(1);
    expect(d.parts).toHaveLength(1);
  });
});
