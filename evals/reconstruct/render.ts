import { meshOf, paint, type View as Turn } from "../../apps/hero/mesh";
import { crayon, tokens } from "../../apps/papercraft/src/theme";
import type { Drawing, Solid } from "../../packs/papercraft";
import type { Run } from "./pipeline";
import type { Case, Counts, RunFacts } from "./types";

export const CARD = { w: 1400, h: 520 };
export const PER_SHEET = 4;

const FRONT: Turn = { yaw: 0, pitch: 0 };
const THREE_QUARTER: Turn = { yaw: -0.55, pitch: 0.32 };
const SIDE: Turn = { yaw: -Math.PI / 2, pitch: 0 };
const BIG = 300;
const SMALL = 150;
const DRAWN = { w: 240, h: 320 };
const TOP = 70;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const pts = (ps: readonly { x: number; y: number }[]) => ps.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
const text = (x: number, y: number, s: string, attrs = "") => `<text x="${x}" y="${y}" ${attrs}>${esc(s)}</text>`;

function drawingSvg(drawing: Drawing, run: RunFacts, x: number, y: number): string {
  const strokes = drawing.strokes.map(
    (s) =>
      `<polyline points="${pts(s.points)}" stroke="${crayon(s.tool)}" stroke-width="${s.tool === "pen" ? 4 : 10}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
  const boxes = run.parts.map(
    ({ id, box }) =>
      `<rect x="${box.x - 6}" y="${box.y - 6}" width="${box.w + 12}" height="${box.h + 12}" fill="none" stroke="#5b4a80" stroke-width="3" stroke-dasharray="10 6"/>` +
      text(box.x - 4, box.y - 12, id, `font-size="26" fill="#5b4a80" font-weight="700"`),
  );
  return `<svg x="${x}" y="${y}" width="${DRAWN.w}" height="${DRAWN.h}" viewBox="0 0 ${drawing.width} ${drawing.height}" overflow="hidden">
<rect width="${drawing.width}" height="${drawing.height}" fill="${tokens.paper}"/>${strokes.join("")}${boxes.join("")}</svg>`;
}

function modelSvg(solids: readonly Solid[], run: RunFacts, turn: Turn, size: number, x: number, y: number, label: string): string {
  const frame = `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="12" fill="${tokens.nightRaised}"/>`;
  const caption = text(x + 10, y + 20, label, `font-size="${size > SMALL ? 14 : 12}" fill="${tokens.inkMuted}"`);
  if (solids.length === 0) {
    const why = [run.stage, ...run.reasons].join(": ");
    return frame + caption + text(x + 12, y + size / 2, `no model (${why.slice(0, size / 6)})`, `font-size="12" fill="${tokens.ink}"`);
  }
  const faces = paint(meshOf(solids), turn, size).map(
    (f) =>
      `<polygon points="${pts(f.points)}" fill="${f.fill}" stroke="#2a2140" stroke-width="1.1" stroke-linejoin="round"/>` +
      f.art.map((a) => `<polyline points="${pts(a)}" fill="none" stroke="#1a1a1a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join(""),
  );
  return frame + `<g transform="translate(${x},${y})">${faces.join("")}</g>` + caption;
}

const counts = (c: Counts) =>
  Object.entries(c)
    .map(([k, n]) => `${k} ${n}`)
    .join(", ");

function planLine(run: RunFacts): string {
  const settings = `${run.settings.heightCm} cm, age band ${run.settings.ageBand}, ${run.settings.sheetLimit} sheets, ${run.lesson} min`;
  if (run.stage !== "planned") return `${settings}: ${run.stage}: ${run.reasons.join("; ")}`;
  const parts = run.chosen.map((c) => `${c.label} ${c.tier === "skip" ? "LEFT OFF" : c.shape}`).join(" · ");
  return `${settings}: ${parts}`;
}

function wrap(s: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of s.split(" ")) {
    if (line.length + word.length + 1 > width && line) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return line ? [...lines, line] : lines;
}

/** One case: the drawing with the parts the adapter read, then the model at 10 cm from three sides and at 15 and 20 cm. */
export function caseSvg(c: Case, number: number, runs: readonly Run[]): string {
  const [main, ...taller] = runs;
  const m = main!;
  const x0 = 16 + DRAWN.w + 16;
  const views = [
    modelSvg(m.solids, m.facts, FRONT, BIG, x0, TOP, `${m.facts.settings.heightCm} cm · front`),
    modelSvg(m.solids, m.facts, THREE_QUARTER, BIG, x0 + BIG + 16, TOP, "three-quarter"),
    modelSvg(m.solids, m.facts, SIDE, BIG, x0 + 2 * (BIG + 16), TOP, "side, from the right (cut-outs edge-on)"),
    ...taller.map((r, i) =>
      modelSvg(r.solids, r.facts, THREE_QUARTER, SMALL, x0 + 3 * (BIG + 16), TOP + i * (SMALL + 20), `${r.facts.settings.heightCm} cm`),
    ),
  ];
  const read = `read: ${m.facts.parts.map((p) => `${p.id}${p.unsure ? "?" : ""} ${p.hint}`).join(", ")}`;
  const expected = `expected (${c.expect.view} view): ${counts(c.expect.solids)}. ${c.expect.note}`;
  const notes = [read, ...runs.flatMap((r) => wrap(planLine(r.facts), 190)), ...wrap(expected, 190)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.w}" height="${CARD.h}" viewBox="0 0 ${CARD.w} ${CARD.h}" font-family="system-ui, Segoe UI, sans-serif">
<rect width="${CARD.w}" height="${CARD.h}" rx="16" fill="${tokens.night}" stroke="${tokens.nightLine}"/>
${text(16, 30, `${String(number).padStart(2, "0")} ${c.id}: ${c.title}`, `font-size="20" font-weight="700" fill="${tokens.ink}"`)}
${text(16, 54, m.facts.verdict ? `10 cm verdict: ${m.facts.verdict.headline}` : `10 cm: ${m.facts.stage}`, `font-size="14" fill="${tokens.inkMuted}"`)}
${drawingSvg(c.drawing, m.facts, 16, TOP)}
${views.join("\n")}
${notes.slice(0, 6).map((line, i) => text(16, TOP + DRAWN.h + 24 + i * 17, line, `font-size="13" fill="${i === 0 ? tokens.inkMuted : tokens.ink}"`)).join("\n")}
</svg>`;
}

/** All cards on one page; `?chunk=N` keeps only the Nth group of four, for screenshots. */
export function contactSheet(cards: readonly string[], summary: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Reconstruction eval</title>
<style>body{margin:0;padding:8px 16px;background:${tokens.night};color:${tokens.ink};font-family:system-ui,"Segoe UI",sans-serif}
h1{font-size:20px;margin:8px 0}p{margin:4px 0 12px;color:${tokens.inkMuted}}.card{margin:0 0 16px;width:${CARD.w}px;height:${CARD.h}px}</style></head>
<body><header><h1>Reconstruction eval: what the pipeline builds from each drawing</h1><p>${esc(summary)}</p></header>
${cards.map((svg, i) => `<div class="card" data-chunk="${Math.floor(i / PER_SHEET) + 1}">${svg}</div>`).join("\n")}
<script>
const chunk = new URLSearchParams(location.search).get("chunk");
if (chunk) {
  document.querySelector("header").remove();
  document.querySelectorAll(".card").forEach((c) => c.dataset.chunk === chunk || c.remove());
}
</script>
</body></html>
`;
}
