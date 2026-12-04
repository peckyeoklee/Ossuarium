import { add, area, bounds, centroid, near, scale, sides, sub, unit, vec, type Vec2 } from "./geometry";
import { A4, PRINT_AREA } from "./sheets";
import type { Drawing, Edge, Face, Net } from "./types";
import { cutOf, type PaperBuild, type Placement, type Sheet } from "./build";

export interface SheetSvgOptions {
  heading?: string;
}

const STYLE = [
  ".cut{fill:none;stroke:#000;stroke-width:.35}",
  ".fold{fill:none;stroke:#000;stroke-width:.3;stroke-dasharray:2 1.5}",
  ".tab{fill:#e4e4e4;stroke:none}",
  ".art{fill:none;stroke:#000;stroke-width:.6;stroke-linecap:round;stroke-linejoin:round}",
  "text{font-family:sans-serif;fill:#000;text-anchor:middle;dominant-baseline:middle}",
  ".name{font-size:4px;font-weight:bold}",
  ".letter{font-size:4px;font-weight:bold}",
  ".glue{font-size:2.6px}",
  ".note{font-size:3px;text-anchor:start}",
].join("");

const n = (x: number) => String(Math.round(x * 100) / 100);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const points = (ps: readonly Vec2[]) => ps.map((p) => `${n(p.x)},${n(p.y)}`).join(" ");
const segment = (a: Vec2, b: Vec2, cls: "cut" | "fold") =>
  `<line class="${cls}" x1="${n(a.x)}" y1="${n(a.y)}" x2="${n(b.x)}" y2="${n(b.y)}"/>`;
const text = (at: Vec2, cls: string, body: string, size?: number) =>
  `<text class="${cls}" x="${n(at.x)}" y="${n(at.y)}"${size === undefined ? "" : ` style="font-size:${n(size)}px"`}>${esc(body)}</text>`;

/** A label's font size that fits a face `width` mm wide: the class's own size, smaller on a small piece (an eye). */
const fitted = (body: string, width: number, max: number) => Math.max(1.4, Math.min(max, width / (0.62 * Math.max(body.length, 1))));

const sameSegment = (e: Edge, a: Vec2, b: Vec2) => (near(e.a, a) && near(e.b, b)) || (near(e.a, b) && near(e.b, a));
const carriesTab = (net: Net, e: Edge) => net.tabs.some((t) => sameSegment(e, t.poly[0]!, t.poly[1]!));

function inside(e: Edge, by: number): Vec2 {
  const u = unit(sub(e.b, e.a));
  return add(scale(add(e.a, e.b), 0.5), scale(vec(-u.y, u.x), by));
}

const isBody = (p: Placement) => p.category === "body";

function tabText(p: Placement, label: string): string {
  if (label !== "") return `glue ${label}`;
  return isBody(p) ? "fold back to stand" : `${p.label}: ${p.net.attach.label}`;
}

function nameAndGlue(p: Placement, front: Face): { under: string[]; over: string[] } {
  const { net } = p;
  const glueFace = net.faces.find((f) => f.id === net.attach.join);
  if (!isBody(p) && glueFace) {
    const c = centroid(glueFace.poly);
    const w = bounds(glueFace.poly).w;
    const name = fitted(p.label, w, 4);
    const glue = fitted(net.attach.label, w, 2.6);
    const small = name < 4 || glue < 2.6;
    return {
      under: [`<polygon class="tab" points="${points(glueFace.poly)}"/>`],
      over: [
        text(add(c, vec(0, -name / 2)), "name", p.label, small ? name : undefined),
        text(add(c, vec(0, glue * 0.9)), "glue", net.attach.label, small ? glue : undefined),
      ],
    };
  }
  if (!isBody(p)) return { under: [], over: [] };
  const others = net.faces.filter((f) => !f.front);
  const base = net.edges.find((e) => e.join === net.attach.join);
  const at =
    others.length > 0
      ? centroid(others.reduce((a, b) => (area(b.poly) > area(a.poly) ? b : a)).poly)
      : base
        ? inside(base, 6)
        : centroid(front.poly);
  return { under: [], over: [text(at, "name", p.label)] };
}

const nearest = (pts: readonly Vec2[], v: Vec2) => pts.reduce((best, q, i) => (Math.hypot(q.x - v.x, q.y - v.y) < Math.hypot(pts[best]!.x - v.x, pts[best]!.y - v.y) ? i : best), 0);

/**
 * The line to cut a flat cut-out along: its drawn outline (dents and all) laid over its face, rather than the
 * face's convex hull. Where a tab joins, the outline is bridged by the tab's straight fold line, so the tab stays
 * attached along its whole edge. Returns an open polyline from one end of the tab's edge to the other, or a closed
 * outline when there is no tab; null when the piece has no drawn outline.
 */
export function cutLine(p: Pick<Placement, "net" | "cut">, front: Face): Vec2[] | null {
  const { net, cut } = p;
  if (net.spec.shape !== "cutout" || !cut || cut.length < 3) return null;
  const frame = bounds(front.poly);
  const pts = cut.map((q) => vec(frame.x + q.x * frame.w, frame.y + q.y * frame.h));
  const base = net.edges.find((e) => carriesTab(net, e));
  if (!base) return [...pts, pts[0]!];
  const [i, j] = [nearest(pts, base.a), nearest(pts, base.b)];
  const m = pts.length;
  const run = (from: number, to: number) => {
    const out: Vec2[] = [];
    for (let k = from; ; k = (k + 1) % m) {
      out.push(pts[k]!);
      if (k === to || out.length > m) break;
    }
    return out;
  };
  const ab = run(i, j);
  const ba = run(j, i);
  // keep the longer way round; the shorter one, between the tab's ends, is replaced by the tab's fold line
  return ab.length >= ba.length ? [base.a, ...ab.slice(1, -1), base.b] : [base.b, ...ba.slice(1, -1), base.a];
}

function netSvg(p: Placement): string {
  const { net } = p;
  const front = net.faces.find((f) => f.front)!;
  const drawn = cutLine(p, front);
  const tabs = net.tabs.flatMap((t) => [
    `<polygon class="tab" points="${points(t.poly)}"/>`,
    ...sides(t.poly).slice(1).map(([a, b]) => segment(a, b, "cut")),
    text(centroid(t.poly), "glue", tabText(p, t.label)),
  ]);
  const edges = net.edges.flatMap((e) => {
    const fold = e.kind === "fold" || carriesTab(net, e);
    return drawn && !fold ? [] : [segment(e.a, e.b, fold ? "fold" : "cut")];
  });
  const outline = drawn ? [`<polyline class="cut" points="${points(drawn)}"/>`] : [];
  const mates = net.tabs
    .filter((t) => t.label !== "")
    .flatMap((t) => net.edges.filter((e) => e.join === t.join && e.kind === "cut" && !carriesTab(net, e)))
    .map((e) => text(inside(e, 3.5), "letter", net.tabs.find((t) => t.join === e.join)!.label));
  const frame = bounds(front.poly);
  const art = p.art.map(
    (stroke) => `<polyline class="art" points="${points(stroke.map((q) => vec(frame.x + q.x * frame.w, frame.y + q.y * frame.h)))}"/>`,
  );
  const { under, over } = nameAndGlue(p, front);
  const transform = p.rotated ? `translate(${n(p.x + net.bbox.h)} ${n(p.y)}) rotate(90)` : `translate(${n(p.x)} ${n(p.y)})`;
  return [`<g transform="${transform}">`, ...under, ...tabs, ...edges, ...outline, ...mates, ...art, ...over, "</g>"].join("");
}

export function renderSheetSvg(sheet: Sheet, opts: SheetSvgOptions = {}): string {
  const scaleBar = [
    segment(vec(PRINT_AREA.x, A4.h - 4), vec(PRINT_AREA.x + 50, A4.h - 4), "cut"),
    text(vec(PRINT_AREA.x + 53, A4.h - 4), "note", "50 mm: if this line is shorter, print at 100% scale"),
  ];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A4.w}mm" height="${A4.h}mm" viewBox="0 0 ${A4.w} ${A4.h}">`,
    `<style>${STYLE}</style>`,
    `<rect width="${A4.w}" height="${A4.h}" fill="#fff"/>`,
    ...(opts.heading ? [text(vec(PRINT_AREA.x, 6), "note", opts.heading)] : []),
    ...sheet.placements.map(netSvg),
    ...scaleBar,
    "</svg>",
  ].join("\n");
}

const PIECE_MARGIN = 3;

/** One part's net on its own, at true size in mm (for a manual step); null when the part has no net. */
export function renderPartSvg(build: PaperBuild, partId: string): string | null {
  const made = build.made.find((m) => m.part.id === partId);
  if (!made) return null;
  const { net, part } = made;
  const cut = cutOf(part, net);
  const placement: Placement = { partId, label: part.label, category: part.category, art: part.attrs.art, ...(cut ? { cut } : {}), net, x: 0, y: 0, w: net.bbox.w, h: net.bbox.h, rotated: false };
  const m = PIECE_MARGIN;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(net.bbox.w + 2 * m)}mm" height="${n(net.bbox.h + 2 * m)}mm" viewBox="${n(-m)} ${n(-m)} ${n(net.bbox.w + 2 * m)} ${n(net.bbox.h + 2 * m)}">`,
    `<style>${STYLE}</style>`,
    netSvg(placement),
    "</svg>",
  ].join("\n");
}

/** A drawing as an SVG picture (sample thumbnails), crayon strokes on white. */
export function drawingSvg(drawing: Drawing, colour: (tool: string) => string): string {
  const pad = 40;
  const all = drawing.strokes.flatMap((st) => st.points);
  const b = all.length > 0 ? bounds(all) : { x: 0, y: 0, w: drawing.width, h: drawing.height };
  const side = Math.max(b.w, b.h) + 2 * pad;
  const x0 = b.x + b.w / 2 - side / 2;
  const y0 = b.y + b.h / 2 - side / 2;
  const lines = drawing.strokes.map(
    (st) =>
      `<polyline points="${points(st.points)}" fill="none" stroke="${colour(st.tool)}" stroke-width="${st.tool === "pen" ? 4 : 10}" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
  return [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(x0)} ${n(y0)} ${n(side)} ${n(side)}">`, `<rect x="${n(x0)}" y="${n(y0)}" width="${n(side)}" height="${n(side)}" fill="#fff"/>`, ...lines, "</svg>"].join("");
}
