import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { BASELINE, loadCases, OUT } from "./load";
import { askedOf, runDrawing } from "./pipeline";
import { CARD, caseSvg, contactSheet, PER_SHEET } from "./render";
import type { CaseFacts } from "./types";

// Renders what the real pipeline makes of every case. `--baseline` also copies the screenshots into baseline/.
const EDGE = process.env.EDGE ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const HEIGHTS = [10, 15, 20] as const;

mkdirSync(OUT, { recursive: true });
const cases = await loadCases();
const cards: string[] = [];
for (const [i, c] of cases.entries()) {
  const runs = await Promise.all(HEIGHTS.map((h) => runDrawing(c.drawing, h, c.expect.view)));
  const asked = await askedOf(c.drawing);
  const facts: CaseFacts = { id: c.id, title: c.title, view: c.expect.view, asked, runs: runs.map((r) => r.facts) };
  writeFileSync(new URL(`${c.id}.json`, OUT), `${JSON.stringify(facts, null, 1)}\n`);
  const svg = caseSvg(c, i + 1, runs);
  writeFileSync(new URL(`${c.id}.svg`, OUT), svg);
  cards.push(svg);
  console.log(`${c.id}: ${runs.map((r) => `${r.facts.settings.heightCm} cm ${r.facts.stage}, ${r.solids.length} solids`).join(" | ")}`);
}

const summary = `${cases.length} drawings, each walked through the app at its default settings and at 15 and 20 cm. Dashed boxes are the parts the adapter read.`;
writeFileSync(new URL("index.html", OUT), contactSheet(cards, summary));
console.log(`wrote ${fileURLToPath(new URL("index.html", OUT))}`);

/** msedge.exe can return before its browser has written the screenshot, so wait for the file to stop growing. */
async function landed(file: URL): Promise<void> {
  let size = 0;
  for (let waited = 0; waited < 30_000; waited += 250) {
    await new Promise((r) => setTimeout(r, 250));
    const now = existsSync(file) ? statSync(file).size : 0;
    if (now > 0 && now === size) return;
    size = now;
  }
  throw new Error(`Edge never wrote ${fileURLToPath(file)}`);
}

// A browser still running on a profile swallows the next launch on that profile, so each shot gets its own.
const profiles = `${tmpdir()}\\reconstruct-eval-edge`;
rmSync(profiles, { recursive: true, force: true });
const sheets = Math.ceil(cases.length / PER_SHEET);
for (let n = 1; n <= sheets; n++) {
  const png = new URL(`contact-${n}.png`, OUT);
  rmSync(png, { force: true });
  const shot = spawnSync(EDGE, [
    "--headless",
    "--disable-gpu",
    "--hide-scrollbars",
    `--user-data-dir=${profiles}\\${n}`,
    `--screenshot=${fileURLToPath(png)}`,
    `--window-size=${CARD.w + 32},${PER_SHEET * (CARD.h + 16) + 16}`,
    `${new URL("index.html", OUT).href}?chunk=${n}`,
  ], { timeout: 60_000 });
  if (shot.status !== 0) throw new Error(`Edge screenshot ${n} failed: ${shot.stderr?.toString() ?? shot.error}`);
  await landed(png);
  console.log(`wrote ${fileURLToPath(png)}`);
  if (process.argv.includes("--baseline")) {
    mkdirSync(BASELINE, { recursive: true });
    copyFileSync(png, new URL(`contact-${n}.png`, BASELINE));
  }
}
