import { describe, expect, it } from "vitest";
import { importViolations } from "./imports";

const sources = (glob: Record<string, string>) => Object.entries(glob).map(([path, source]) => [path.replace(/^(\.\.\/)+/, ""), source] as const);

const packSources = sources(
  import.meta.glob<string>("../../packs/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }),
);
const coreSources = sources(
  import.meta.glob<string>(["../**/*.ts", "!../**/*.test.ts", "!../conformance/**"], { query: "?raw", import: "default", eager: true }),
);

describe("pack imports", () => {
  it("pack-import-rule: every file under packs/ imports only its own pack and core types, pack and vision", () => {
    const violations = packSources.flatMap(([path, source]) => importViolations(path, source));
    expect(violations).toEqual([]);
  });

  it("flags an import from another pack and from other core modules, in every import form", () => {
    const source = [
      `import { a } from "../kitchen/judge";`,
      `export { createSession } from "../../core/engine.ts";`,
      `const m = await import("../../core/decide");`,
      `import "../../core/assemble";`,
    ].join("\n");
    expect(importViolations("packs/costume/judge.ts", source)).toEqual([
      "packs/costume/judge.ts: imports another pack (../kitchen/judge)",
      ...["core/engine", "core/decide", "core/assemble"].map((m) => `packs/costume/judge.ts: imports ${m}; packs may use only core/types, core/pack and core/vision`),
    ]);
  });

  it("allows the pack's own files, core types, pack and vision, and npm packages", () => {
    const source = [
      `import type { Part } from "../../../core/types";`,
      `import { definePack } from "../../../core/pack.ts";`,
      `import type { Reader } from "../../../core/vision";`,
      `import { net } from "./geometry";`,
      `import fc from "fast-check";`,
    ].join("\n");
    expect(importViolations("packs/example/nets/box.ts", source)).toEqual([]);
  });

  it("pack-never-fetches: no pack file calls fetch, XMLHttpRequest or a socket", () => {
    const hits = packSources.filter(([, source]) => /\b(fetch\s*\(|XMLHttpRequest|WebSocket|node:https?)/.test(source)).map(([path]) => path);
    expect(hits).toEqual([]);
  });
});

describe("core holds no model SDK and no key", () => {
  it("core-has-no-sdk-import: core imports no npm package and reads no key", () => {
    expect(coreSources.length).toBeGreaterThan(5);
    const bad = coreSources.flatMap(([path, source]) => {
      const pkgs = [...source.matchAll(/from\s*["']([^."'][^"']*)["']/g)].map((m) => m[1]!);
      const keys = /process\.env|API_KEY|OPENROUTER|import\.meta\.env/.test(source) ? ["reads a key or env"] : [];
      return [...pkgs, ...keys].map((x) => `${path}: ${x}`);
    });
    expect(bad).toEqual([]);
  });
});
