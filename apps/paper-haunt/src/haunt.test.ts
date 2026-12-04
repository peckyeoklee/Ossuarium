// Paper Haunt requirements (.kiro/specs/paper-haunt/requirements.md): the samples, the shapes they read as, and
// the manual's wording.
import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/index";
import type { Plan, Solid } from "../../../core/types";
import pack, { prices } from "../../../packs/papercraft";
import { readDrawing } from "../../../packs/papercraft/adapter";
import { toCoreParts } from "../../../packs/papercraft/reading";
import { drawings } from "../../../packs/papercraft/samples/drawings";

function planOf(id: string): Plan {
  const d = drawings.find((x) => x.id === id)!;
  const parts = toCoreParts(readDrawing(d.drawing).parts);
  const s = createSession({ pack, settings: { skill: d.skill, heightMm: d.heightMm }, price: (k) => prices[k] ?? null });
  s.setParts(parts);
  parts.forEach((p) => s.confirmPart(p.id));
  return s.plan();
}
const solidsOf = (plan: Plan, prefix: string): Solid[] => (plan.model === "model unavailable" ? [] : plan.model.solids.filter((s) => s.partId.startsWith(prefix)));
const centre = (s: Solid, i: number) => s.center[i]!;
const top = (s: Solid) => s.center[1] + s.size[1] / 2;
const bottom = (s: Solid) => s.center[1] - s.size[1] / 2;

describe("Paper Haunt samples (R1)", () => {
  it("offers a bat, a jack-o'-lantern, a ghost and one monster", () => {
    expect(drawings.map((d) => d.id)).toEqual(["bat", "jack-o-lantern", "ghost", "one-eyed-monster"]);
    expect(pack.samples.map((s) => s.id)).toEqual(drawings.map((d) => d.id));
  });

  it("every sample glues together into a plan with a manual at the age and height it opens with", () => {
    for (const d of drawings) {
      const plan = planOf(d.id);
      expect(plan.manual.steps.length).toBeGreaterThan(0);
      expect(plan.parts.every((r) => r.status === "chosen")).toBe(true);
    }
  });
});

describe("shapes read from the drawing (R2)", () => {
  it("bat: a round body with two mirrored flat wings, one on each side", () => {
    const plan = planOf("bat");
    const [body] = solidsOf(plan, "body");
    const wings = solidsOf(plan, "wing");
    expect(body!.kind).toBe("sphere");
    expect(wings).toHaveLength(2);
    expect(wings.every((w) => w.kind === "cutout")).toBe(true);
    const [l, r] = [...wings].sort((a, b) => centre(a, 0) - centre(b, 0));
    expect(centre(l!, 0) + body!.size[0] / 2).toBeCloseTo(centre(body!, 0) - l!.size[0] / 2, 6);
    expect(centre(r!, 0) - body!.size[0] / 2).toBeCloseTo(centre(body!, 0) + r!.size[0] / 2, 6);
    expect(centre(l!, 0) - centre(body!, 0)).toBeCloseTo(centre(body!, 0) - centre(r!, 0), 6);
    // the right wing's outline is the left one's mirror image
    expect(r!.outline).toEqual(l!.outline!.map(([u, v]) => [1 - u, v]));
  });

  it("jack-o'-lantern: a round body, a small stem on top, eyes and a mouth cut flat on the front", () => {
    const plan = planOf("jack-o-lantern");
    const [body] = solidsOf(plan, "body");
    const [stem] = solidsOf(plan, "stem");
    expect(body!.kind).toBe("sphere");
    expect(bottom(stem!)).toBeCloseTo(top(body!), 6);
    expect(stem!.size[0]).toBeLessThan(body!.size[0] / 4);
    for (const face of [...solidsOf(plan, "eye"), ...solidsOf(plan, "mouth")]) {
      expect(face.kind).toBe("cutout");
      expect(face.center[2] - face.size[2] / 2).toBeCloseTo(body!.center[2] + body!.size[2] / 2, 6);
    }
  });

  it("ghost: a flat cut-out body with a wavy hem and a round head on top", () => {
    const plan = planOf("ghost");
    const [body] = solidsOf(plan, "body");
    const [head] = solidsOf(plan, "head");
    expect(body!.kind).toBe("cutout");
    expect(head!.kind).toBe("sphere");
    expect(bottom(head!)).toBeCloseTo(top(body!), 6);
    // the hem's dents: outline points near the bottom that are not on the bottom edge
    const low = body!.outline!.filter(([, v]) => v > 0.75);
    expect(Math.max(...low.map(([, v]) => v)) - Math.min(...low.map(([, v]) => v))).toBeGreaterThan(0.1);
  });
});

describe("the manual's wording (R4)", () => {
  const all = drawings.flatMap((d) => planOf(d.id).manual.steps);

  it("words every step through the pack's instruct hook: short, concrete fold-and-glue text", () => {
    for (const s of all) {
      expect(s.title).not.toMatch(/^(Attach|Start with|Add) the /);
      expect(s.text).toMatch(/Cut out|Glue|Stand/);
      expect(s.text.length).toBeLessThan(200);
    }
    expect(all.some((s) => /Score the dashed lines/.test(s.text))).toBe(true);
    expect(all.some((s) => /each side/.test(s.title))).toBe(true);
  });

  it("never mentions time and never speaks the engine's words", () => {
    for (const s of all) {
      const words = [s.title, s.text, ...s.tips].join(" ");
      expect(words).not.toMatch(/\b(minutes?|mins?|hours?|hrs?|seconds?)\b/i);
      expect(words).not.toMatch(/\b(recipe|option|seeded|replayed|engine|confidence)\b/i);
    }
  });

  it("the verdict is one plain line with no price in it", () => {
    for (const d of drawings) {
      const v = planOf(d.id).verdict;
      expect(v).toMatch(/^\d+ parts? to cut and fold/);
      expect(v).not.toMatch(/\$/);
    }
  });
});
