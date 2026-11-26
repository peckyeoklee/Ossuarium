import { expect, it } from "vitest";
import { solve } from "./solver";
import type { Skill, SolverPart } from "./types";

function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function tradeoffParts(seed: number): SolverPart[] {
  const r = random(seed);
  return Array.from({ length: 40 }, (_, i) => {
    const cost = 500 + Math.floor(r() * 4500);
    const minutes = 10 + Math.floor(r() * 110);
    return {
      label: `part ${i + 1}`,
      options: [0, 1, 2, 3].map((k) => ({
        cost: Math.round(cost * (4 - k) * (0.5 + r())),
        minutes: Math.round(minutes * (k + 1) * (0.5 + r())),
        skill: (k + 1) as Skill,
      })),
    };
  });
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

it("solves 40 parts x 4 options under 50 ms median in Node (the browser figure needs a browser run)", () => {
  const problems = Array.from({ length: 30 }, (_, i) => tradeoffParts(i + 1));
  const constraints = { budget: 150_000, minutes: 3_000, skill: 5 as Skill };
  for (const parts of problems.slice(0, 5)) solve(parts, constraints);
  const times = problems.map((parts) => {
    const start = performance.now();
    const r = solve(parts, constraints);
    const ms = performance.now() - start;
    expect(r.feasible ? r.choice.length : r.closest?.choice.length).toBe(40);
    return ms;
  });
  console.log(`solve 40x4: median ${median(times).toFixed(2)} ms, max ${Math.max(...times).toFixed(2)} ms, n=${times.length}`);
  expect(median(times)).toBeLessThan(50);
});
