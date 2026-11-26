import { add, area, bounds, centroid, near, scale, sides, sub, unit, vec, type Vec2 } from "./geometry";
import { A4, PRINT_AREA } from "./pack";
import type { Edge, Face, Net } from "./types";
import type { Placement, Sheet } from "./verdict";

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
const text = (at: Vec2, cls: string, body: string) => `<text class="${cls}" x="${n(at.x)}" y="${n(at.y)}">${esc(body)}</text>`;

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
    return {
      under: [`<polygon class="tab" points="${points(glueFace.poly)}"/>`],
      over: [text(add(c, vec(0, -2)), "name", p.label), text(add(c, vec(0, 2.5)), "glue", net.attach.label)],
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

function netSvg(p: Placement): string {
  const { net } = p;
  const tabs = net.tabs.flatMap((t) => [
    `<polygon class="tab" points="${points(t.poly)}"/>`,
    ...sides(t.poly).slice(1).map(([a, b]) => segment(a, b, "cut")),
    text(centroid(t.poly), "glue", tabText(p, t.label)),
  ]);
  const edges = net.edges.map((e) => segment(e.a, e.b, e.kind === "fold" || carriesTab(net, e) ? "fold" : "cut"));
  const mates = net.tabs
    .filter((t) => t.label !== "")
    .flatMap((t) => net.edges.filter((e) => e.join === t.join && e.kind === "cut" && !carriesTab(net, e)))
    .map((e) => text(inside(e, 3.5), "letter", net.tabs.find((t) => t.join === e.join)!.label));
  const front = net.faces.find((f) => f.front)!;
  const frame = bounds(front.poly);
  const art = p.art.map(
    (stroke) => `<polyline class="art" points="${points(stroke.map((q) => vec(frame.x + q.x * frame.w, frame.y + q.y * frame.h)))}"/>`,
  );
  const { under, over } = nameAndGlue(p, front);
  const transform = p.rotated ? `translate(${n(p.x + net.bbox.h)} ${n(p.y)}) rotate(90)` : `translate(${n(p.x)} ${n(p.y)})`;
  return [`<g transform="${transform}">`, ...under, ...tabs, ...edges, ...mates, ...art, ...over, "</g>"].join("");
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
