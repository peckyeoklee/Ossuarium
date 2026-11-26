import { describe, expect, it } from "vitest";
import { importViolations } from "./imports";

const packSources = import.meta.glob<string>("../../packs/**/*.{ts,tsx,js,jsx,mjs,cjs,mts,cts}", {
  query: "?raw",
  import: "default",
  eager: true,
});

describe("pack imports (pack-contract Requirement 2.1-2.2)", () => {
  it("every file under packs/ imports only its own pack and core types, pack and vision", () => {
    const violations = Object.entries(packSources).flatMap(([path, source]) =>
      importViolations(path.replace(/^(\.\.\/)+/, ""), source),
    );
    expect(violations).toEqual([]);
  });

  it("flags an import from another pack", () => {
    expect(importViolations("packs/costume/judge.ts", `import { recipe } from "../kitchen/judge";`)).toEqual([
      "packs/costume/judge.ts: imports another pack (../kitchen/judge)",
    ]);
  });

  it("flags core modules other than types, pack and vision, in every import form", () => {
    const source = [
      `import {\n  solve,\n  frontier,\n} from "../../core/solver";`,
      `export { createSession } from "../../core/engine.ts";`,
      `const m = await import("../../core/subplan");`,
      `import "../../core/assemble";`,
    ].join("\n");
    expect(importViolations("packs/papercraft/judge.ts", source)).toEqual(
      ["core/solver", "core/engine", "core/subplan", "core/assemble"].map(
        (m) => `packs/papercraft/judge.ts: imports ${m}; packs may use only core/types, core/pack and core/vision`,
      ),
    );
  });

  it("allows the pack's own files, core types, pack and vision, and npm packages", () => {
    const source = [
      `import type { Part } from "../../../core/types";`,
      `import { definePack } from "../../../core/pack.ts";`,
      `import type { VisionAdapter } from "../../../core/vision";`,
      `import { net } from "./geometry";`,
      `import { box } from "../geometry/index.ts";`,
      `import fc from "fast-check";`,
    ].join("\n");
    expect(importViolations("packs/papercraft/nets/box.ts", source)).toEqual([]);
  });
});
