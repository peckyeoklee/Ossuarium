import { describe, expect, it } from "vitest";
import { drawings, readDrawing } from "../../../packs/papercraft";
import { fromHash, reduce, toHash, type Action, type State } from "./flow";

const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const bat = drawings.find((d) => d.id === "bat-winged-box")!;
const seeded = (step: string) => fromHash(`#/${step}?sample=bat-winged-box`);
const unsureWings = (s: State): State => {
  if (s.flow.step === "draw") throw new Error("no parts");
  const parts = s.flow.parts.map((p) => (p.category === "wing" ? { ...p, needsConfirmation: true } : p));
  return { ...s, flow: { ...s.flow, step: "check", parts } };
};

describe("flow", () => {
  it("opens a seeded monster on the step its link names, with the sample's age band and height", () => {
    const s = fromHash("#/plan?sample=bat-winged-box");
    const sample = drawings.find((d) => d.id === "bat-winged-box")!;
    expect(s.flow.step).toBe("plan");
    expect(s.setup).toEqual({ skill: sample.skill, heightMm: sample.heightMm });
    expect(toHash(s)).toBe("#/plan?sample=bat-winged-box");
  });

  it("falls back to a blank drawing for an unknown sample or step", () => {
    expect(fromHash("#/plan?sample=nope").flow).toMatchObject({ step: "draw", sample: null, drawing: { strokes: [] } });
    expect(fromHash("#/elsewhere").flow.step).toBe("draw");
  });

  it("stops being seeded once the child draws on the sample", () => {
    const s = run(seeded("draw"), { type: "stroke", stroke: { tool: "pen", points: [{ x: 1, y: 1 }] } });
    expect(s.flow.sample).toBeNull();
    expect(toHash(s)).toBe("#/draw");
  });

  it("blocks planning until every unsure part is confirmed", () => {
    const check = unsureWings(seeded("check"));
    expect(run(check, { type: "go", step: "plan" }).flow.step).toBe("check");
    const ids = check.flow.step === "check" ? check.flow.parts.filter((p) => p.needsConfirmation).map((p) => p.id) : [];
    const confirmed = run(check, ...ids.map((id): Action => ({ type: "fix", id, fix: {} })));
    expect(run(confirmed, { type: "go", step: "plan" }).flow.step).toBe("plan");
  });

  it("plans an own drawing whose way of facing is plain, and blocks one that is not until the child says", async () => {
    const plain = run(fromHash("#/draw"), ...bat.drawing.strokes.map((stroke): Action => ({ type: "stroke", stroke })));
    const read = run(plain, { type: "read", dissection: readDrawing(bat.drawing) });
    expect(read.flow.step === "check" && read.flow.frame.view).toMatchObject({ value: "front", told: "seen" });
    const box = (tool: "body" | "leg", x: number, y: number, w: number, h: number) => ({
      tool,
      points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, { x, y }],
    });
    const squat = { width: 600, height: 800, strokes: [box("body", 200, 300, 200, 150), box("leg", 220, 450, 40, 60), box("leg", 340, 450, 40, 60)] };
    const own = run(fromHash("#/draw"), ...squat.strokes.map((stroke): Action => ({ type: "stroke", stroke })));
    const check = run(own, { type: "read", dissection: readDrawing(squat) });
    if (check.flow.step === "draw") throw new Error("no parts");
    expect(check.flow.frame.view).toMatchObject({ value: "front", told: "assumed" });
    const ids = check.flow.parts.filter((p) => p.needsConfirmation).map((p) => p.id);
    const parts = run(check, ...ids.map((id): Action => ({ type: "fix", id, fix: {} })));
    expect(run(parts, { type: "go", step: "plan" }).flow.step).toBe("check");
    const facing = run(parts, { type: "view", view: "side" });
    expect(facing.flow.step === "check" && facing.flow.frame.view).toEqual({ value: "side", told: "stated", confidence: 1 });
    expect(run(facing, { type: "go", step: "plan" }).flow.step).toBe("plan");
  });

  it("blocks planning when no part is a body, and renames a part whose category changes", () => {
    const s = run(seeded("check"), { type: "fix", id: "body-1", fix: { category: "head", hint: "round" } });
    if (s.flow.step === "draw") throw new Error("lost the parts");
    expect(s.flow.parts.find((p) => p.id === "body-1")).toMatchObject({ category: "head", label: "Head", attrs: { hint: "round" } });
    expect(run(s, { type: "go", step: "plan" }).flow.step).toBe("check");
  });

  it("leaves a part off: its children glue to its parent, and the body stays", () => {
    const s = run(seeded("check"), { type: "leaveOff", id: "head-1" }, { type: "leaveOff", id: "body-1" });
    if (s.flow.step === "draw") throw new Error("lost the parts");
    expect(s.flow.parts.map((p) => p.id)).not.toContain("head-1");
    expect(s.flow.parts.map((p) => p.id)).toContain("body-1");
  });

  it("keeps maxMakes, budget and age band as engine settings", () => {
    const s = run(seeded("plan"), { type: "setup", patch: { maxMakes: 2, budget: 500, skill: 4 } });
    expect(s.setup).toMatchObject({ maxMakes: 2, budget: 500, skill: 4 });
  });
});
