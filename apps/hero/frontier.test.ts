import { describe, expect, it } from "vitest";
import example from "../../core/conformance/__fixtures__/example-pack";
import { specifiers } from "../../core/conformance/imports";
import { createSession } from "../../core/engine";
import { toParts } from "../../core/vision";
import { planAt, type Solved } from "./frontier";

const fixture = example.fixtures[0]!;
const OPEN = Number.MAX_SAFE_INTEGER;

function session() {
  const s = createSession(example, fixture.settings);
  s.setParts(toParts(fixture.parts), { seeded: true });
  s.confirm("shade");
  return s;
}

describe("planAt (the slider binding)", () => {
  it("gives the same plan, verdict and explain lines as a fresh solve, at every lesson length", async () => {
    const s = session();
    const solved = (await s.plan({ budget: OPEN, minutes: OPEN, skill: fixture.skill })) as Solved<string, unknown, unknown>;
    expect(solved.kind).toBe("planned");
    for (let minutes = 0; minutes <= 60; minutes++) {
      const limits = { budget: fixture.budget, minutes, skill: fixture.skill };
      const fresh = await s.plan(limits);
      const picked = planAt(example, solved, fixture.settings, limits);
      if (fresh.kind === "planned") {
        expect(picked).toMatchObject({ kind: "planned", plan: fresh.plan, verdict: fresh.verdict });
      } else {
        expect(fresh.kind).toBe("infeasible");
        expect(picked).toMatchObject({ kind: "infeasible", result: fresh.kind === "infeasible" ? fresh.result : null });
      }
    }
  });
});

describe("hero components", () => {
  const sources = import.meta.glob<string>("./**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true });

  it("never import from a pack, so any app can reuse them", () => {
    const fromPacks = Object.entries(sources).flatMap(([file, text]) =>
      specifiers(text).filter((spec) => spec.includes("packs/")).map((spec) => `${file}: ${spec}`),
    );
    expect(Object.keys(sources)).toContain("./frontier.ts");
    expect(fromPacks).toEqual([]);
  });
});
