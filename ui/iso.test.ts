import { describe, expect, it } from "vitest";
import type { Solid } from "../core/types";
import { batManual } from "./fixtures";
import { fit, isoScene, project } from "./iso";
import type { Pt, ViewBox } from "./iso";

const box = (partId: string, center: [number, number, number], size: [number, number, number], copy = 0): Solid => ({ partId, copy, center, size });
const inside = (p: Pt, v: ViewBox) => p[0] >= v.x - 1e-9 && p[0] <= v.x + v.w + 1e-9 && p[1] >= v.y - 1e-9 && p[1] <= v.y + v.h + 1e-9;
const lastScene = batManual.steps[batManual.steps.length - 1]!.scene;

describe("project", () => {
  it("maps the origin to the origin and y up to screen up", () => {
    expect(project([0, 0, 0])).toEqual([0, 0]);
    expect(project([0, 10, 0])).toEqual([0, -10]);
  });
  it("sends +x right-down and +z left-down by 30 degrees", () => {
    const [x1, y1] = project([10, 0, 0]);
    const [x2, y2] = project([0, 0, 10]);
    expect(x1).toBeCloseTo(8.66, 2);
    expect(y1).toBe(5);
    expect(x2).toBeCloseTo(-8.66, 2);
    expect(y2).toBe(5);
  });
  it("never returns -0", () => {
    expect(Object.is(project([0, -0, 0])[1], -0)).toBe(false);
  });
});

describe("isoScene", () => {
  it("is deterministic: the same solids give the same scene", () => {
    const a = isoScene(lastScene.solids, { highlight: lastScene.highlight, explode: lastScene.explode });
    const b = isoScene(lastScene.solids.map((s) => ({ ...s })), { highlight: [...lastScene.highlight], explode: lastScene.explode });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("does not depend on the input order", () => {
    const solids = lastScene.solids;
    const a = isoScene(solids, { highlight: ["wing"], explode: [0, 70, 0] });
    const b = isoScene([...solids].reverse(), { highlight: ["wing"], explode: [0, 70, 0] });
    expect(b.boxes.map((x) => x.key)).toEqual(a.boxes.map((x) => x.key));
  });

  it("draws three visible faces per box, each a quadrilateral", () => {
    const s = isoScene(lastScene.solids);
    expect(s.boxes).toHaveLength(lastScene.solids.length);
    for (const b of s.boxes) {
      expect(b.faces.map((f) => f.kind)).toEqual(["left", "right", "top"]);
      for (const f of b.faces) expect(f.points).toHaveLength(4);
    }
  });

  it("fits every face point and arrow point inside the viewBox, with padding", () => {
    for (const step of batManual.steps) {
      const s = isoScene(step.scene.solids, { highlight: step.scene.highlight, explode: step.scene.explode });
      const pts = [...s.boxes.flatMap((b) => b.faces.flatMap((f) => f.points)), ...s.arrows.flatMap((a) => [a.from, a.to, ...a.head])];
      for (const p of pts) expect(inside(p, s.viewBox)).toBe(true);
      const xs = pts.map((p) => p[0]);
      expect(Math.min(...xs)).toBeGreaterThan(s.viewBox.x);
    }
  });

  it("fit() pads by the given fraction of the longer side and handles no points", () => {
    expect(fit([[0, 0], [100, 50]], 0.1)).toEqual({ x: -10, y: -10, w: 120, h: 70 });
    expect(fit([])).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });

  it("explode moves only the highlighted solids, by the projected offset", () => {
    const solids = lastScene.solids;
    const still = isoScene(solids, { highlight: ["wing"] });
    const moved = isoScene(solids, { highlight: ["wing"], explode: [0, 70, 0] });
    const byKey = new Map(still.boxes.map((b) => [b.key, b]));
    for (const b of moved.boxes) {
      const before = byKey.get(b.key)!;
      const dy = b.faces[2]!.points[0]![1] - before.faces[2]!.points[0]![1];
      const dx = b.faces[2]!.points[0]![0] - before.faces[2]!.points[0]![0];
      if (b.partId === "wing") {
        expect(dx).toBeCloseTo(0, 6);
        expect(dy).toBeCloseTo(-70, 6);
      } else {
        expect(b.faces).toEqual(before.faces);
      }
    }
  });

  it("draws one arrow per highlighted solid when exploded, none when not", () => {
    expect(isoScene(lastScene.solids, { highlight: ["wing"], explode: [0, 70, 0] }).arrows).toHaveLength(2);
    expect(isoScene(lastScene.solids, { highlight: ["wing"] }).arrows).toHaveLength(0);
  });

  it("ends the arrow on the attach face: a head lifted 70 mm points at the body's top", () => {
    const solids = [box("body", [0, 50, 0], [100, 100, 100]), box("head", [0, 125, 0], [50, 50, 50])];
    const s = isoScene(solids, { highlight: ["head"], explode: [0, 70, 0] });
    const [arrow] = s.arrows;
    expect(arrow!.to).toEqual(project([0, 100, 0]));
    // the line leaves the floating head below its centre
    expect(arrow!.from[1]).toBeGreaterThan(project([0, 195, 0])[1]);
    expect(arrow!.from[1]).toBeLessThan(arrow!.to[1]);
  });

  it("counts highlighted solids for the ×N callout", () => {
    expect(isoScene(lastScene.solids, { highlight: ["wing"] }).highlightCount).toBe(2);
    expect(isoScene(lastScene.solids, { highlight: ["body"] }).highlightCount).toBe(1);
    expect(isoScene(lastScene.solids).highlightBounds).toBeNull();
  });

  it("paints far boxes before near ones: parent before the child on top, the -x wing before the body", () => {
    const order = isoScene(lastScene.solids).boxes.map((b) => b.key);
    const at = (k: string) => order.indexOf(k);
    expect(at("body#0")).toBeLessThan(at("head#0"));
    expect(at("head#0")).toBeLessThan(at("eye#0"));
    expect(at("wing#0")).toBeLessThan(at("body#0"));
    expect(at("body#0")).toBeLessThan(at("wing#1"));
  });

  it("returns an empty scene with a default viewBox for no solids", () => {
    const s = isoScene([]);
    expect(s.boxes).toEqual([]);
    expect(s.viewBox).toEqual({ x: 0, y: 0, w: 100, h: 100 });
  });
});
