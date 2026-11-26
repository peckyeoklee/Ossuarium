import { describe, expect, it } from "vitest";
import { meshOf, paint, type Painted, type Solid, type Vec2, type Vec3 } from "./mesh";

const SIZE = 400;
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

function cube(id: string, c: Vec3, r: number, tint = "#ff0000", art?: Vec2[][]): Solid {
  const p = (x: number, y: number, z: number) => v(c.x + x * r, c.y + y * r, c.z + z * r);
  const faces = [
    { poly: [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], front: true },
    { poly: [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)] },
    { poly: [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)] },
    { poly: [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)] },
    { poly: [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)] },
    { poly: [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)] },
  ];
  return { partId: id, label: id, tint, faces, ...(art && { art: { face: 0, strokes: art } }) };
}

function card(id: string, c: Vec3, w: number, h: number): Solid {
  const front = [v(c.x - w / 2, c.y - h / 2, c.z), v(c.x + w / 2, c.y - h / 2, c.z), v(c.x + w / 2, c.y + h / 2, c.z), v(c.x - w / 2, c.y + h / 2, c.z)];
  return { partId: id, label: id, tint: "#00ffff", faces: [{ poly: front, front: true }, { poly: [...front].reverse() }] };
}

const draw = (solids: Solid[], yaw = 0, pitch = 0) => paint(meshOf(solids), { yaw, pitch }, SIZE);
const keys = (painted: Painted[]) => painted.map((p) => p.key);
const mid = (ps: readonly Vec2[]) => ({ x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length });
const channels = (fill: string) => fill.match(/\d+/g)!.map(Number);
const light = (fill: string) => channels(fill).reduce((s, c) => s + c, 0);

function insideConvex(p: Vec2, poly: readonly Vec2[]): boolean {
  const turns = poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  });
  return turns.every((t) => t >= -1e-6) || turns.every((t) => t <= 1e-6);
}

describe("paint", () => {
  it("shows only the faces turned toward the viewer", () => {
    const box = [cube("box", v(0, 0, 0), 10)];
    expect(keys(draw(box))).toEqual(["box:0"]);
    expect(keys(draw(box, 0, 0.3)).sort()).toEqual(["box:0", "box:4"]);
    expect(draw(box, 0.5, 0.3)).toHaveLength(3);
    expect(keys(draw(box, Math.PI))).toEqual(["box:1"]);
  });

  it("projects with x to the right and y up", () => {
    const painted = draw([cube("up-right", v(50, 50, 0), 5), cube("down-left", v(-50, -50, 0), 5)]);
    const at = (key: string) => mid(painted.find((p) => p.key === key)!.points);
    expect(at("up-right:0").x).toBeGreaterThan(at("down-left:0").x);
    expect(at("up-right:0").y).toBeLessThan(at("down-left:0").y);
  });

  it("keeps the whole model in view at every angle", () => {
    const solids = [cube("a", v(0, 0, 0), 30), cube("b", v(80, 40, -20), 10), card("c", v(-60, -30, 31), 20, 10)];
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 0.3) {
      for (const pitch of [-0.5, 0, 0.4, 1]) {
        const ps = draw(solids, yaw, pitch).flatMap((p) => p.points);
        expect(ps.every((p) => p.x >= 0 && p.x <= SIZE && p.y >= 0 && p.y <= SIZE)).toBe(true);
      }
    }
  });

  it("paints the nearer of two overlapping solids last, from the front and from behind", () => {
    const solids = [cube("far", v(0, 0, -40), 10), cube("near", v(0, 0, 40), 10)];
    const order = (yaw: number) => keys(draw(solids, yaw, 0.2)).map((k) => k.split(":")[0]);
    expect(order(0).at(-1)).toBe("near");
    expect(order(0)[0]).toBe("far");
    expect(order(Math.PI).at(-1)).toBe("far");
  });

  it("paints a card glued low on a face after that face, though the face's middle is nearer", () => {
    const solids = [cube("body", v(0, 0, 0), 50), card("eye", v(0, -40, 50.5), 20, 12)];
    for (const pitch of [0.2, 0.6, 1]) {
      const order = keys(draw(solids, 0.3, pitch));
      expect(order.indexOf("eye:0")).toBeGreaterThan(order.indexOf("body:0"));
    }
  });

  it("blends paper white with the tint and lights faces turned to the light more brightly", () => {
    const painted = draw([cube("box", v(0, 0, 0), 10, "#ff0000")], -0.4, 0.4);
    const fill = (key: string) => painted.find((p) => p.key === key)!.fill;
    const [r, g, b] = channels(fill("box:4"));
    expect(r).toBeGreaterThan(g!);
    expect(g).toBeGreaterThan(100);
    expect(b).toBeGreaterThan(100);
    expect(light(fill("box:4"))).toBeGreaterThan(light(fill("box:2")));
  });

  it("draws face art on its face, reading left to right and top to bottom, and hides it with the face", () => {
    const stroke = [
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.9, y: 0.9 },
    ];
    const solids = [cube("head", v(0, 0, 0), 10, "#ffb347", [stroke])];
    const [topLeft, topRight, bottomRight] = draw(solids).find((p) => p.key === "head:0")!.art[0]!;
    expect(topRight!.x).toBeGreaterThan(topLeft!.x);
    expect(topRight!.y).toBeCloseTo(topLeft!.y, 9);
    expect(bottomRight!.y).toBeGreaterThan(topRight!.y);
    for (const yaw of [-1, -0.4, 0.4, 1]) {
      const face = draw(solids, yaw, 0.3).find((p) => p.key === "head:0")!;
      expect(face.art.flat().every((p) => insideConvex(p, face.points))).toBe(true);
    }
    expect(draw(solids, Math.PI).find((p) => p.key === "head:0")).toBeUndefined();
  });

  it("paints nothing for no solids", () => {
    expect(draw([])).toEqual([]);
  });
});
