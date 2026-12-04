import { describe, expect, it } from "vitest";
import type { Solid } from "../core/types";
import { batManual } from "./fixtures";
import { MIN_SIZE, cleanOutline, explodeOffsets, fit, isoScene, project } from "./iso";
import type { IsoBox, Pt, ViewBox } from "./iso";
import type { Axis, Primitive } from "../core/types";

const box = (partId: string, center: [number, number, number], size: [number, number, number], copy = 0): Solid => ({ partId, copy, center, size });
const inside = (p: Pt, v: ViewBox) => p[0] >= v.x - 1e-9 && p[0] <= v.x + v.w + 1e-9 && p[1] >= v.y - 1e-9 && p[1] <= v.y + v.h + 1e-9;
// A hand-placed bat made only of boxes (mm, y up), for the box-drawing tests. The real engine bat is in ./fixtures.
const BOX_BAT: Solid[] = [
  box("body", [0, 70, 0], [90, 140, 70]),
  box("head", [0, 175, 0], [80, 70, 64]),
  box("ear", [-24, 230, 0], [22, 40, 16]),
  box("ear", [24, 230, 0], [22, 40, 16], 1),
  box("eye", [-18, 186, 34], [16, 16, 4]),
  box("eye", [18, 186, 34], [16, 16, 4], 1),
  box("fang", [-10, 158, 34], [8, 12, 4]),
  box("fang", [10, 158, 34], [8, 12, 4], 1),
  box("wing", [-130, 95, 0], [170, 110, 8]),
  box("wing", [130, 95, 0], [170, 110, 8], 1),
];
const lastScene = { solids: BOX_BAT, highlight: ["wing"], explode: [0, 70, 0] as [number, number, number] };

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

  it("draws three visible faces per box, each a quadrilateral, with a bold outline and the light Y inside", () => {
    const s = isoScene(lastScene.solids, { minSize: 0 });
    expect(s.boxes).toHaveLength(lastScene.solids.length);
    for (const b of s.boxes) {
      expect(b.kind).toBe("box");
      expect([...b.faces.map((f) => f.kind)].sort()).toEqual(["left", "right", "top"]);
      for (const f of b.faces) expect(f.points).toHaveLength(4);
      expect(b.outline).toHaveLength(6);
      expect(b.faces.flatMap((f) => f.creases)).toHaveLength(3);
      expect(b.faces.flatMap((f) => f.edges)).toHaveLength(0);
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
    // minSize 0: the minimum drawn size depends on the whole drawing, which grows when the ears lift
    const still = isoScene(solids, { highlight: ["ear"], minSize: 0 });
    const moved = isoScene(solids, { highlight: ["ear"], explode: [0, 70, 0], minSize: 0 });
    const byKey = new Map(still.boxes.map((b) => [b.key, b]));
    for (const b of moved.boxes) {
      const before = byKey.get(b.key)!;
      const dy = b.outline![0]![1] - before.outline![0]![1];
      const dx = b.outline![0]![0] - before.outline![0]![0];
      if (b.partId === "ear") {
        expect(dx).toBeCloseTo(0, 6);
        expect(dy).toBeCloseTo(-70, 6);
      } else {
        expect(b.faces).toEqual(before.faces);
      }
    }
  });

  it("moves mirrored copies on opposite faces out of their own face, by the step's distance", () => {
    const hl = new Set(["wing"]);
    const offsets = explodeOffsets(BOX_BAT, hl, [0, 70, 0]);
    const [left, right] = BOX_BAT.filter((s) => s.partId === "wing");
    expect(offsets.get(left!)).toEqual([-70, 0, 0]);
    expect(offsets.get(right!)).toEqual([70, 0, 0]);
    // copies on one face (two ears on top) keep the step's offset
    const ears = explodeOffsets(BOX_BAT, new Set(["ear"]), [0, 50, 0]);
    for (const s of BOX_BAT.filter((x) => x.partId === "ear")) expect(ears.get(s)).toEqual([0, 50, 0]);
    // the engine's bat: the two wings explode sideways, away from the body
    const step = batManual.steps.find((st) => st.partIds.includes("wing"))!;
    const real = explodeOffsets(step.scene.solids, new Set(step.scene.highlight), step.scene.explode);
    const xs = step.scene.solids.filter((s) => s.partId === "wing").map((s) => Math.sign(real.get(s)![0]) * Math.sign(s.center[0]));
    expect(xs).toEqual([1, 1]);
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

// ---------- primitives ----------
const KINDS: Primitive[] = ["box", "cylinder", "cone", "sphere", "wedge", "pyramid", "cutout"];
const AXES: Axis[] = ["x", "y", "z"];
const GHOST: [number, number][] = [[0.5, 0], [0.9, 0.2], [1, 1], [0.75, 0.85], [0.5, 1], [0.25, 0.85], [0, 1], [0.1, 0.2]];
const prim = (kind: Primitive, axis: Axis = "y", center: [number, number, number] = [0, 40, 0], size: [number, number, number] = [60, 80, 50], partId: string = kind): Solid => ({
  partId,
  copy: 0,
  center,
  size,
  kind,
  axis,
  ...(kind === "cutout" ? { outline: GHOST } : {}),
});
const drawn = (b: IsoBox): Pt[] => [...b.faces.flatMap((f) => [...f.points, ...f.creases.flat(), ...f.edges.flat()]), ...(b.outline ?? [])];
/** screen bounds of the projected corners of a solid's bounding box. */
function boxBounds(s: Solid, offset: [number, number, number] = [0, 0, 0]): ViewBox {
  const pts: Pt[] = [];
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) {
    pts.push(project([s.center[0] + offset[0] + (dx * s.size[0]) / 2, s.center[1] + offset[1] + (dy * s.size[1]) / 2, s.center[2] + offset[2] + (dz * s.size[2]) / 2]));
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}
const within = (p: Pt, v: ViewBox) => p[0] >= v.x - 0.011 && p[0] <= v.x + v.w + 0.011 && p[1] >= v.y - 0.011 && p[1] <= v.y + v.h + 0.011;

describe("primitives", () => {
  it.each(KINDS.flatMap((k) => AXES.map((a) => [k, a] as const)))("draws a %s along %s with visible faces and a bold silhouette", (kind, axis) => {
    const [b] = isoScene([prim(kind, axis)]).boxes;
    expect(b!.kind).toBe(kind);
    expect(b!.faces.length).toBeGreaterThan(0);
    for (const f of b!.faces) expect(f.points.length).toBeGreaterThanOrEqual(3);
    if (kind === "cutout") {
      expect(b!.outline).toBeNull();
      expect(b!.faces.flatMap((f) => f.edges).length).toBeGreaterThan(0);
    } else {
      expect(b!.outline!.length).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(KINDS.flatMap((k) => AXES.map((a) => [k, a] as const)))("keeps every projected point of a %s along %s inside its projected bounding box", (kind, axis) => {
    const solids = [prim(kind, axis, [10, 40, -5], [70, 90, 40]), prim("box", "y", [0, 200, 0], [6, 6, 6], "tiny")];
    const s = isoScene(solids, { minSize: 0 });
    const b = s.boxes.find((x) => x.partId === kind)!;
    const bb = boxBounds(solids[0]!);
    for (const p of drawn(b)) expect(within(p, bb)).toBe(true);
  });

  it("draws a box exactly as its bounding box: the outline spans the projected box", () => {
    const s = prim("box", "y", [5, 40, -3], [60, 80, 50]);
    const [b] = isoScene([s]).boxes;
    const xs = b!.outline!.map((p) => p[0]), ys = b!.outline!.map((p) => p[1]);
    const bb = boxBounds(s);
    expect(Math.min(...xs)).toBeCloseTo(bb.x, 1);
    expect(Math.max(...ys)).toBeCloseTo(bb.y + bb.h, 1);
    expect(Math.min(...ys)).toBeCloseTo(bb.y, 1);
  });

  it("uses 12 segments for a cylinder and an 8 × 6 mesh for a sphere", () => {
    const hull = (k: Primitive) => isoScene([prim(k, "y", [0, 0, 0], [60, 60, 60])]).boxes[0]!;
    // a cylinder seen from above shows its 12-sided top cap
    expect(hull("cylinder").faces.some((f) => f.points.length === 12)).toBe(true);
    // the visible half of an 8 × 6 sphere: never more than its 48 faces
    expect(hull("sphere").faces.length).toBeGreaterThan(10);
    expect(hull("sphere").faces.length).toBeLessThanOrEqual(48);
  });

  it("draws no line on the smooth seams of curved meshes, only on real creases", () => {
    const at = (k: Primitive) => isoScene([prim(k, "y", [0, 0, 0], [60, 60, 60])]).boxes[0]!.faces.flatMap((f) => f.creases);
    expect(at("sphere")).toHaveLength(0);
    expect(at("cone")).toHaveLength(0);
    // a cylinder's only light line is the front of its top rim: no vertical side seams
    const cyl = at("cylinder");
    expect(cyl.length).toBeGreaterThan(0);
    for (const [a, b] of cyl) expect(Math.abs(a[0] - b[0])).toBeGreaterThan(0.5);
  });

  it("is deterministic for every primitive", () => {
    const solids = KINDS.map((k, i) => prim(k, AXES[i % 3]!, [i * 80, 40, 0], [60, 80, 50]));
    const a = JSON.stringify(isoScene(solids, { highlight: ["cone"], explode: [0, 50, 0] }));
    const b = JSON.stringify(isoScene(solids.map((s) => ({ ...s })).reverse(), { highlight: ["cone"], explode: [0, 50, 0] }));
    expect(b).toBe(a);
  });

  it("paints back to front across primitives: a sphere on a cylinder after it, a cone in front after the sphere", () => {
    const solids = [
      prim("sphere", "y", [0, 130, 0], [60, 60, 60]),
      prim("cylinder", "y", [0, 50, 0], [80, 100, 80]),
      prim("cone", "y", [0, 130, 70], [30, 40, 30]),
    ];
    const order = isoScene(solids).boxes.map((b) => b.partId);
    expect(order).toEqual(["cylinder", "sphere", "cone"]);
  });

  it("orders the faces of a cutout back to front: its front face comes last", () => {
    const [b] = isoScene([prim("cutout", "y", [0, 40, 0], [80, 80, 20])]).boxes;
    const last = b!.faces[b!.faces.length - 1]!;
    expect(last.points).toHaveLength(GHOST.length);
    expect(last.kind).toBe("left");
  });

  it("falls back to a box for a cutout with a bad outline", () => {
    const bad: ([number, number][] | undefined)[] = [undefined, [], [[0, 0], [1, 1]], [[0, 0], [0.5, 0.5], [1, 1]], [[0, 0], [1, 0], [Number.NaN, 1]], [[0.2, 0.2], [0.2, 0.2], [0.2, 0.2]]];
    for (const outline of bad) {
      expect(cleanOutline(outline)).toBeNull();
      const [b] = isoScene([{ partId: "cape", copy: 0, center: [0, 40, 0], size: [60, 80, 10], kind: "cutout", outline }]).boxes;
      expect(b!.kind).toBe("box");
      expect(b!.faces).toHaveLength(3);
      expect(b!.outline).toHaveLength(6);
    }
    expect(cleanOutline([[0, 0], [1, 0], [1, 1], [0, 0]])).toHaveLength(3); // a closing repeat is dropped
  });

  it("explode moves only the highlighted solids, for every primitive", () => {
    const solids = KINDS.map((k, i) => prim(k, "y", [i * 90, 40, 0], [60, 80, 50]));
    for (const kind of KINDS) {
      const still = isoScene(solids, { highlight: [kind] });
      const moved = isoScene(solids, { highlight: [kind], explode: [0, 60, 0] });
      expect(moved.arrows).toHaveLength(1);
      for (const b of moved.boxes) {
        const before = still.boxes.find((x) => x.key === b.key)!;
        const dy = b.faces[0]!.points[0]![1] - before.faces[0]!.points[0]![1];
        if (b.partId === kind) expect(dy).toBeCloseTo(-60, 1);
        else expect(b.faces).toEqual(before.faces);
      }
    }
  });
});

describe("minimum drawn size", () => {
  const body = prim("cylinder", "y", [0, 100, 0], [200, 200, 200], "body");
  const eye = prim("sphere", "y", [-40, 150, 100], [6, 6, 2], "eye");
  const side = (b: IsoBox) => {
    const pts = drawn(b);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  };

  it("enlarges a tiny solid about its centre to MIN_SIZE of the drawing and leaves a large one unchanged", () => {
    const s = isoScene([body, eye], { highlight: ["eye"] });
    const big = s.boxes.find((b) => b.partId === "body")!, small = s.boxes.find((b) => b.partId === "eye")!;
    expect(big.scale).toBe(1);
    expect(small.scale).toBeGreaterThan(1);
    const plain = isoScene([body, eye], { minSize: 0 });
    const all = plain.boxes.flatMap(drawn);
    const longer = Math.max(Math.max(...all.map((p) => p[0])) - Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1])) - Math.min(...all.map((p) => p[1])));
    expect(side(small)).toBeCloseTo(MIN_SIZE * longer, 0);
    // about its own centre
    const c = project(eye.center);
    const b = s.boxes.find((x) => x.partId === "eye")!.outline!;
    const xs = b.map((p) => p[0]), ys = b.map((p) => p[1]);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(c[0], 0);
    expect((Math.min(...ys) + Math.max(...ys)) / 2).toBeCloseTo(c[1], 0);
    // the large solid is drawn exactly as without the rule
    expect(isoScene([body, eye], { highlight: ["eye"], minSize: 0 }).boxes.find((x) => x.partId === "body")).toEqual(big);
  });

  it("never shrinks anything, and minSize 0 turns it off", () => {
    const s = isoScene([body, eye], { minSize: 0 });
    for (const b of s.boxes) expect(b.scale).toBe(1);
    const huge = isoScene([body, eye], { minSize: 0.9 });
    for (const b of huge.boxes) expect(b.scale).toBeGreaterThanOrEqual(1);
    expect(huge.boxes.find((b) => b.partId === "eye")!.scale).toBeGreaterThan(isoScene([body, eye]).boxes.find((b) => b.partId === "eye")!.scale);
  });

  it("enlarges the bat fixture's fangs but not its body", () => {
    const s = isoScene(lastScene.solids);
    expect(s.boxes.find((b) => b.key === "fang#0")!.scale).toBeGreaterThan(1);
    expect(s.boxes.find((b) => b.key === "body#0")!.scale).toBe(1);
  });
});

describe("yaw (camera turn)", () => {
  // a round body with an eye glued on its front face, left of centre: the shape that drew eyes off the body's edge
  const round: Solid = { partId: "body", copy: 0, center: [0, 50, 0], size: [100, 100, 100], kind: "sphere" };
  const eye: Solid = { partId: "eye", copy: 0, center: [-30, 60, 51], size: [16, 16, 2], kind: "cylinder", axis: "z" };
  const centreOf = (b: IsoBox): Pt => {
    const pts = b.faces.flatMap((x) => x.points);
    return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  };
  const onBody = (yaw: number) => {
    const s = isoScene([round, eye], { yaw, minSize: 0 });
    const body = s.boxes.find((b) => b.partId === "body")!;
    const hull = body.outline!;
    const [cx, cy] = centreOf(s.boxes.find((b) => b.partId === "eye")!);
    const mid = centreOf(body);
    const r = Math.max(...hull.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])));
    return Math.hypot(cx - mid[0], cy - mid[1]) / r; // 0 = drawn at the body's centre, about 1 = on its edge
  };
  it("is off by default: yaw 0 draws exactly what no yaw draws", () => {
    expect(isoScene(BOX_BAT, { yaw: 0, highlight: ["wing"], explode: [0, 70, 0] })).toEqual(isoScene(BOX_BAT, { highlight: ["wing"], explode: [0, 70, 0] }));
  });
  it("yaw 35 draws a front-glued eye on the round body, not on its edge", () => {
    expect(onBody(0)).toBeGreaterThan(0.85);
    expect(onBody(35)).toBeLessThan(0.8);
    expect(onBody(35)).toBeLessThan(onBody(0) - 0.15);
  });
  it("stays deterministic and keeps every solid, its arrows and the callout count", () => {
    const a = isoScene(BOX_BAT, { yaw: 35, highlight: ["wing"], explode: [0, 70, 0] });
    expect(isoScene([...BOX_BAT].reverse(), { yaw: 35, highlight: ["wing"], explode: [0, 70, 0] }).boxes.map((b) => b.key)).toEqual(a.boxes.map((b) => b.key));
    expect(isoScene(BOX_BAT, { yaw: 35, highlight: ["wing"], explode: [0, 70, 0] })).toEqual(a);
    expect(a.boxes).toHaveLength(BOX_BAT.length);
    expect(a.arrows).toHaveLength(2);
    expect(a.highlightCount).toBe(2);
  });
  it("paints a front part after the body it sits on", () => {
    const keys = isoScene([round, eye], { yaw: 35 }).boxes.map((b) => b.partId);
    expect(keys.indexOf("eye")).toBeGreaterThan(keys.indexOf("body"));
  });
});
