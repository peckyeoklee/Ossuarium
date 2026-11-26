import { describe, expect, it } from "vitest";
import type { Skill } from "../../../core/types";
import { stated, toParts } from "../../../core/vision";
import pack, {
  drawings,
  previewSolids,
  strokeAdapter,
  type Drawing,
  type Net,
  type PaperPlan,
  type PaperSettings,
  type Solid,
  type Vec2,
  type Vec3,
} from "../../../packs/papercraft";
import { convexHull, length, separation } from "../../../packs/papercraft/geometry";
import { pickLesson, solve } from "./solve";

const AGES: Skill[] = [1, 2, 3, 4, 5];
const HEIGHTS: PaperSettings["heightCm"][] = [10, 15, 20];
const LESSONS = [10, 14, 20, 30, 40, 90];
const FACES = { box: 6, pyramid: 5, triprism: 5, hexprism: 8, cutout: 2 };

async function plansFor(drawing: Drawing, settings: PaperSettings, lessons: readonly number[]): Promise<PaperPlan[]> {
  const read = { frame: { view: stated("front") }, parts: toParts((await strokeAdapter.dissect(drawing)).parts) };
  const outcome = await solve(read, settings, true);
  if (outcome.kind !== "planned") return [];
  return lessons.flatMap((minutes) => {
    const picked = pickLesson(outcome, settings, minutes);
    return picked.kind === "planned" ? [picked.plan] : [];
  });
}

const bat = drawings.find((d) => d.id === "bat-winged-box")!;
const smallWings: Drawing = {
  ...bat.drawing,
  strokes: bat.drawing.strokes.map((s) =>
    s.tool === "wing" ? { ...s, points: s.points.map((p) => ({ x: 300 + (p.x - 300) * 0.6, y: 430 + (p.y - 430) * 0.5 })) } : s,
  ),
};
const monsters = [...drawings, { ...bat, id: "small-winged-bat", drawing: smallWings }];

const cases = (
  await Promise.all(
    monsters.flatMap((d) =>
      AGES.flatMap((ageBand) =>
        HEIGHTS.map(async (heightCm) => {
          const settings = { ...d.settings, ageBand, heightCm };
          return (await plansFor(d.drawing, settings, LESSONS)).map((plan) => ({ id: d.id, settings, plan }));
        }),
      ),
    ),
  )
).flat();

const pairs = cases.flatMap(({ plan }) => {
  const solids = previewSolids(plan);
  return plan.chosen.flatMap(({ part, option }) => {
    const solid = solids.find((s) => s.partId === part.id);
    return option.payload && solid ? [{ plan, part, net: option.payload, solid }] : [];
  });
});

const sub = (a: Vec3, b: Vec3) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const norm = (a: Vec3) => Math.sqrt(dot(a, a));
function newell(poly: readonly Vec3[]): Vec3 {
  return poly.reduce(
    (n, p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      return { x: n.x + (p.y - q.y) * (p.z + q.z), y: n.y + (p.z - q.z) * (p.x + q.x), z: n.z + (p.x - q.x) * (p.y + q.y) };
    },
    { x: 0, y: 0, z: 0 },
  );
}
const area3 = (poly: readonly Vec3[]) => norm(newell(poly)) / 2;
const unitNormal = (poly: readonly Vec3[]) => {
  const n = newell(poly);
  const l = norm(n);
  return { x: n.x / l, y: n.y / l, z: n.z / l };
};
const area2 = (poly: readonly Vec2[]) =>
  Math.abs(poly.reduce((s, p, i) => s + p.x * poly[(i + 1) % poly.length]!.y - poly[(i + 1) % poly.length]!.x * p.y, 0)) / 2;
const netArea = (net: Net) => net.faces.reduce((s, f) => s + area2(f.poly), 0);
const points = (solid: Solid) => solid.faces.flatMap((f) => f.poly);
const extent = (ps: readonly Vec3[], k: "x" | "y" | "z") => [Math.min(...ps.map((p) => p[k])), Math.max(...ps.map((p) => p[k]))];
const front = (solid: Solid) => solid.faces.find((f) => f.front)!;
const fixed = (n: number) => n.toFixed(6);
const footprint = (solid: Solid) => convexHull(points(solid).map((p) => ({ x: p.x, y: p.y })));
const gap = ([a0, a1]: number[], [b0, b1]: number[]) => Math.max(0, b0! - a1!, a0! - b1!);

function drawnBox(plan: PaperPlan, box: { x: number; y: number; w: number; h: number }) {
  const body = plan.chosen.find((c) => c.part.category === "body")!.part;
  const s = (cases.find((c) => c.plan === plan)!.settings.heightCm * 10) / body.attrs.bodyHeightPx;
  const cx = body.attrs.box.x + body.attrs.box.w / 2;
  const cy = body.attrs.box.y + body.attrs.box.h / 2;
  return { x: [(box.x - cx) * s, (box.x + box.w - cx) * s], y: [(cy - box.y - box.h) * s, (cy - box.y) * s] };
}

describe("previewSolids on the seeded monsters, planned by the engine", () => {
  it("covers every shape across age bands, heights and lesson lengths (small wings fold as triangle prisms)", () => {
    expect(cases.length).toBeGreaterThan(100);
    expect(new Set(pairs.map((p) => p.net.spec.shape))).toEqual(new Set(Object.keys(FACES)));
  });

  it("builds one solid per chosen part, leaves skipped parts out, and tints each with its crayon", () => {
    for (const { plan } of cases) {
      const solids = previewSolids(plan);
      const kept = plan.chosen.filter((c) => c.option.tier !== "skip");
      expect(solids.map((s) => s.partId)).toEqual(kept.map((c) => c.part.id));
      for (const [i, s] of solids.entries()) {
        const category = kept[i]!.part.category;
        expect(s.tint).toBe(pack.theme.tokens[`crayon${category[0]!.toUpperCase()}${category.slice(1)}`]);
      }
    }
    expect(cases.some(({ plan }) => plan.chosen.some((c) => c.option.tier === "skip"))).toBe(true);
  });

  it("folds each option into its shape: box 6 faces, pyramid 5, triangle prism 5, hexagon prism 8, card 2", () => {
    for (const { net, solid } of pairs) expect(solid.faces).toHaveLength(FACES[net.spec.shape]);
  });

  it("gives every fold solid the paper area of its net, tabs left out, within 0.5%", () => {
    for (const { net, solid } of pairs.filter((p) => p.net.spec.shape !== "cutout")) {
      const paper = netArea(net);
      const folded = solid.faces.reduce((s, f) => s + area3(f.poly), 0);
      expect(Math.abs(folded - paper) / paper).toBeLessThan(0.005);
    }
  });

  it("keeps every face flat", () => {
    for (const { solid } of pairs) {
      const size = Math.max(...(["x", "y", "z"] as const).map((k) => extent(points(solid), k)).map(([a, b]) => b! - a!));
      for (const f of solid.faces) {
        const n = unitNormal(f.poly);
        const off = f.poly.map((p) => Math.abs(dot(sub(p, f.poly[0]!), n)));
        expect(Math.max(...off)).toBeLessThan(1e-9 * size + 1e-9);
      }
    }
  });

  it("makes a flat cut-out a card in the x-y plane: a front facing the viewer and a back, each the net's face", () => {
    for (const { net, solid } of pairs.filter((p) => p.net.spec.shape === "cutout")) {
      const [z0, z1] = extent(points(solid), "z");
      expect(z1! - z0!).toBeLessThan(1e-9);
      expect(unitNormal(front(solid).poly).z).toBeCloseTo(1, 9);
      expect(unitNormal(solid.faces.find((f) => !f.front)!.poly).z).toBeCloseTo(-1, 9);
      expect(area3(front(solid).poly)).toBeCloseTo(netArea(net), 6);
    }
  });

  it("sizes each solid from its drawn box, scaled so the body is the monster's height, and keeps the body where it was drawn", () => {
    for (const { plan, part, net, solid } of pairs) {
      const drawn = drawnBox(plan, part.attrs.box);
      const [x0, x1] = extent(points(solid), "x");
      const [y0, y1] = extent(points(solid), "y");
      if (net.spec.shape === "cutout") {
        expect(x1! - x0!).toBeLessThanOrEqual(drawn.x[1]! - drawn.x[0]! + 1e-6);
        expect(y1! - y0!).toBeLessThanOrEqual(drawn.y[1]! - drawn.y[0]! + 1e-6);
      } else {
        expect([x1! - x0!, y1! - y0!].map(fixed)).toEqual([drawn.x[1]! - drawn.x[0]!, drawn.y[1]! - drawn.y[0]!].map(fixed));
      }
      if (part.category === "body" && net.spec.shape !== "cutout") expect([x0, x1, y0, y1].map((n) => fixed(n!))).toEqual([...drawn.x, ...drawn.y].map(fixed));
    }
  });

  it("glues every part to another part, as the sheets do", () => {
    for (const { plan } of cases) {
      const solids = previewSolids(plan);
      for (const solid of solids.filter((s) => !s.partId.startsWith("body"))) {
        const touching = solids.some(
          (other) =>
            other !== solid &&
            length(separation(footprint(solid), footprint(other))) < 1e-6 &&
            gap(extent(points(solid), "z"), extent(points(other), "z")) <= 1,
        );
        expect(touching, `${solid.partId} touches nothing`).toBe(true);
      }
    }
  });

  it("leaves parts that touch in the drawing where they were drawn", () => {
    const blob = cases.find((c) => c.id === "one-eyed-blob" && c.plan.chosen.every((p) => p.option.tier === "fold" || p.part.category === "eye"))!;
    for (const solid of previewSolids(blob.plan).filter((s) => !s.partId.startsWith("eye"))) {
      const part = blob.plan.chosen.find((c) => c.part.id === solid.partId)!.part;
      const drawn = drawnBox(blob.plan, part.attrs.box);
      const [x0, x1] = extent(points(solid), "x");
      const [y0, y1] = extent(points(solid), "y");
      expect([x0, x1, y0, y1].map((n) => fixed(n!))).toEqual([...drawn.x, ...drawn.y].map(fixed));
    }
  });

  it("drops the lizard's floating head straight down onto its folded body, closing the gap the child left plus 1 mm of glue", () => {
    const folds = (plan: PaperPlan, category: string) => plan.chosen.some((c) => c.part.category === category && c.option.tier === "fold");
    const lizard = cases.find((c) => c.id === "long-tailed-lizard" && folds(c.plan, "head") && folds(c.plan, "body"))!;
    const head = lizard.plan.chosen.find((c) => c.part.category === "head")!.part;
    const body = lizard.plan.chosen.find((c) => c.part.category === "body")!.part;
    const solid = previewSolids(lizard.plan).find((s) => s.partId === head.id)!;
    const drawn = drawnBox(lizard.plan, head.attrs.box);
    const gapMm = drawn.y[0]! - drawnBox(lizard.plan, body.attrs.box).y[1]!;
    const [x0] = extent(points(solid), "x");
    const [y0] = extent(points(solid), "y");
    expect(gapMm).toBeGreaterThan(0);
    expect(x0).toBeCloseTo(drawn.x[0]!, 6);
    expect(drawn.y[0]! - y0!).toBeCloseTo(gapMm + 1, 6);
  });

  it("puts face art on its part's front face, facing the viewer", () => {
    const withArt = pairs.filter((p) => p.part.attrs.art.length > 0);
    expect(withArt.length).toBeGreaterThan(0);
    for (const { part, solid } of withArt) {
      expect(solid.art).toBeDefined();
      expect(solid.faces[solid.art!.face]!.front).toBe(true);
      expect(unitNormal(solid.faces[solid.art!.face]!.poly).z).toBeGreaterThan(0.5);
      expect(solid.art!.strokes).toEqual(part.attrs.art);
    }
    expect(pairs.filter((p) => p.part.attrs.art.length === 0).every((p) => p.solid.art === undefined)).toBe(true);
  });
});

describe("the one-eyed blob's eye", () => {
  const eyes = pairs.filter((p) => p.part.category === "eye");
  const bodyTier = (plan: PaperPlan) => plan.chosen.find((c) => c.part.category === "body")!.option.tier;
  const within = (v: number, [lo, hi]: number[]) => v > lo! && v < hi!;

  it("sits on the front face of the body it was drawn on, fold or flat", () => {
    expect(new Set(eyes.map((e) => bodyTier(e.plan)))).toEqual(new Set(["fold", "flat"]));
    for (const { plan, solid } of eyes) {
      const face = front(previewSolids(plan).find((s) => s.partId.startsWith("body"))!);
      const n = unitNormal(face.poly);
      const gaps = points(solid).map((p) => dot(sub(p, face.poly[0]!), n));
      expect(Math.min(...gaps)).toBeGreaterThan(0);
      expect(Math.max(...gaps)).toBeLessThanOrEqual(1);
      const [x0, x1] = extent(points(solid), "x");
      const [y0, y1] = extent(points(solid), "y");
      expect(within((x0! + x1!) / 2, extent(face.poly, "x"))).toBe(true);
      expect(within((y0! + y1!) / 2, extent(face.poly, "y"))).toBe(true);
    }
  });
});

describe("moving the drawing", () => {
  it.each(drawings.map((d) => [d.id, d] as const))("%s: translating every stroke does not change the solids", async (_, d) => {
    const moved: Drawing = { ...d.drawing, strokes: d.drawing.strokes.map((s) => ({ ...s, points: s.points.map((p) => ({ x: p.x - 37, y: p.y + 23 })) })) };
    const [before] = await plansFor(d.drawing, d.settings, [d.minutes]);
    const [after] = await plansFor(moved, d.settings, [d.minutes]);
    const rounded = (solids: Solid[]) => JSON.stringify(solids, (_, v) => (typeof v === "number" ? Math.round(v * 1e6) / 1e6 + 0 : v));
    expect(rounded(previewSolids(after!))).toBe(rounded(previewSolids(before!)));
  });
});
