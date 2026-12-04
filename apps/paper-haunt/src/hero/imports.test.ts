import { describe, expect, it } from "vitest";
import { specifiers } from "../../../../core/conformance/imports";

describe("hero components", () => {
  const sources = import.meta.glob<string>("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

  it("never import from a pack, so any app can reuse them", () => {
    const fromPacks = Object.entries(sources).flatMap(([file, text]) =>
      specifiers(text).filter((spec) => spec.includes("packs/")).map((spec) => `${file}: ${spec}`),
    );
    expect(Object.keys(sources)).toContain("./mesh.ts");
    expect(fromPacks).toEqual([]);
  });
});
