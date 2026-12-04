// Library page checks that need no browser: the page's claims match the code they describe.
// Relative imports only: vitest has no "skeleton-key" alias.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allLaws } from "../../../core/conformance/laws";
import { conformance } from "../../../core/conformance/suite";
import { createSession } from "../../../core/engine";
import example from "../../../packs/example";
import minimal from "../../../packs/example/minimal";
import { lineCount, tokenize } from "./highlight";
import { LAW_GROUPS, LAW_IDS, LAW_TEXT } from "./laws";
import { MINIMAL, PACK_FILES, PROOF, QUICKSTART } from "./sources";

// The minimal pack shown on the page passes every conformance law, like a real pack.
conformance(minimal);

describe("library page", () => {
  it("lists exactly the law ids in core/conformance/laws.ts, in allLaws order, each with a line of text", () => {
    expect(LAW_IDS).toEqual(allLaws.map((l) => l.id));
    expect(LAW_GROUPS.map((g) => g.key)).toEqual(["laws", "shapeLaws", "manualLaws"]);
    expect(Object.keys(LAW_TEXT).sort()).toEqual([...LAW_IDS].sort());
  });

  it('"Write a pack in ~50 lines" stays true for the minimal pack', () => {
    expect(MINIMAL.lines).toBeGreaterThanOrEqual(40);
    expect(MINIMAL.lines).toBeLessThanOrEqual(55);
    expect(lineCount("a\nb\n")).toBe(2);
  });

  it("the highlighter gives back every file unchanged", () => {
    for (const f of [...PACK_FILES, QUICKSTART]) expect(tokenize(f.source).map((t) => t.text).join("")).toBe(f.source);
    expect(tokenize('const a = "x"; // hi').map((t) => t.kind)).toEqual(["keyword", "plain", "string", "plain", "comment"]);
  });

  it("the red-then-green proof splits into a failing run and a passing run", () => {
    expect(PROOF.red).toMatch(/exit status: 1/);
    expect(PROOF.green).toMatch(/exit status: 0/);
    expect(PROOF.red).toContain("law-touches-parent-no-centre-inside");
  });

  it("the demo samples: the full birdhouse holds back the 0.40 hook, the pole birdhouse counts its 0.60 perch", () => {
    const held = (sampleId: string) => {
      const sample = example.samples.find((s) => s.id === sampleId)!;
      const s = createSession({ pack: example, settings: { skill: 3, heightMm: 300 }, price: (k) => sample.prices[k] ?? null });
      s.setParts(sample.reading);
      return s.plan().parts.filter((r) => r.status === "needsConfirm").map((r) => r.partId);
    };
    expect(held("birdhouse-full")).toEqual(["hook"]);
    const pole = example.samples.find((s) => s.id === "birdhouse-pole")!;
    expect(pole.reading.find((p) => p.id === "perch")!.confidence).toBe(0.6);
    expect(held("birdhouse-pole")).toEqual(["hook"]);
  });
});

describe("npm run new-pack: id validation", () => {
  const run = (...args: string[]) => spawnSync("node", ["scripts/new-pack.mjs", ...args], { encoding: "utf8" });
  it.each([
    ["", "give a pack id"],
    ["Lantern", "lowercase"],
    ["9lives", "start with a letter"],
    ["has space", "lowercase"],
    ["x", "2 to 40"],
    ["trailing-", "hyphen"],
    ["double--dash", "hyphen"],
    ["example", "reserved"],
    ["../escape", "lowercase"],
  ])("refuses %j", (id, why) => {
    const r = run(...(id ? [id] : []));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(why);
    if (id) expect(existsSync(`packs/${id}`)).toBe(id === "example");
  });
  it("refuses to overwrite an existing pack folder", () => {
    const r = run("costume");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("already exists");
  });
});
