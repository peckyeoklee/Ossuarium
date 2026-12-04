// Drives the built app with Playwright: every sample end to end at 1440x900 and 390x844, timed, with a screenshot
// per stage; then "Change a part", the upload path with no reader, and the printed manual as a PDF.
// Run: npx -y -p playwright@1.57.0 node apps/closet-necromancer/scripts/drive.mjs  (preview on http://localhost:4174)
/* global console, process */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// npx puts <cache>/node_modules/.bin on PATH; load playwright from the sibling package (it is not a repo dependency).
const entry = (process.env.PATH ?? "").split(":").map((bin) => join(bin, "..", "playwright", "index.mjs")).find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node ...`");
const { chromium } = await import(pathToFileURL(entry).href);

const URL = process.env.URL ?? "http://localhost:4174/";
const OUT = "apps/closet-necromancer/screenshots";
mkdirSync(OUT, { recursive: true });
const SAMPLES = ["witch-stairs", "witch-pink-skirt", "vampire-pirate-hat", "vampire-street"];
const NAMES = { "witch-stairs": "Witch on the stairs", "witch-pink-skirt": "Witch in pink", "vampire-pirate-hat": "Vampire, wide hat", "vampire-street": "Vampire, top hat" };
const VIEWS = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

const browser = await chromium.launch();
const results = [];
const errors = [];
for (const [view, viewport] of Object.entries(VIEWS)) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${view}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${view} console: ${m.text()}`));
  for (const id of SAMPLES) {
    await page.goto(URL);
    await page.waitForLoadState("networkidle");
    if (id === SAMPLES[0]) await page.screenshot({ path: `${OUT}/${view}-1-pick.png`, fullPage: true });
    const t0 = Date.now();
    let clicks = 0;
    await page.getByRole("button", { name: new RegExp(NAMES[id]) }).click();
    clicks++;
    await page.getByRole("heading", { name: "Check the parts" }).waitFor();
    // keep the first unsure part, leave the rest out
    const keep = page.getByRole("button", { name: "Keep it" });
    if ((await keep.count()) > 0) {
      await keep.first().click();
      clicks++;
    }
    await page.screenshot({ path: `${OUT}/${view}-${id}-2-confirm.png`, fullPage: true });
    await page.getByRole("button", { name: "Next: skill and budget" }).click();
    clicks++;
    await page.getByText("Hot glue, foam, hand-sewing").click();
    clicks++;
    await page.getByText("$100", { exact: true }).click();
    clicks++;
    if (id === SAMPLES[0]) await page.screenshot({ path: `${OUT}/${view}-3-choose.png`, fullPage: true });
    await page.getByRole("button", { name: "Make my manual" }).click();
    clicks++;
    await page.locator(".sk-manual").waitFor();
    const ms = Date.now() - t0;
    await page.screenshot({ path: `${OUT}/${view}-${id}-4-manual-top.png` });
    await page.screenshot({ path: `${OUT}/${view}-${id}-4-manual-full.png`, fullPage: true });
    if (view === "mobile" && id === SAMPLES[1]) {
      await page.locator(".cn-drawer > summary").click();
      await page.locator(".cn-drawer").screenshot({ path: `${OUT}/mobile-5-change-drawer.png` });
      await page.locator(".cn-drawer > summary").click();
    }
    const steps = await page.locator(".sk-step").count();
    const tiles = await page.locator(".sk-tile").count();
    results.push({ view, id, clicks, ms, steps, tiles });
  }
  await ctx.close();
}

// Change a part, live (desktop): switch the first "Buy it" part to "Own it" and check the manual follows.
{
  const ctx = await browser.newContext({ viewport: VIEWS.desktop });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.getByRole("button", { name: /Witch on the stairs/ }).click();
  await page.getByRole("button", { name: "Next: skill and budget" }).click();
  await page.getByRole("button", { name: "Make my manual" }).click();
  await page.locator(".sk-manual").waitFor();
  const before = await page.locator(".cn-total__amount").textContent();
  const row = page.locator(".cn-row").first();
  const name = await row.locator(".cn-row__name").textContent();
  await row.getByRole("radio", { name: "Own it" }).click();
  const after = await page.locator(".cn-total__amount").textContent();
  const tile = await page.locator(".sk-tile").first().locator(".sk-how").textContent();
  await page.screenshot({ path: `${OUT}/desktop-5-change-own.png` });
  results.push({ change: { part: name, before, after, firstTileHow: tile } });
  // the ⓘ popover
  await page.locator(".cn-aside .sk-priceinfo__btn").nth(1).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/desktop-6-price-popover.png` });
  await page.keyboard.press("Escape");
  // print
  await page.emulateMedia({ media: "print" });
  await page.screenshot({ path: `${OUT}/print-preview.png`, fullPage: true });
  await page.pdf({ path: `${OUT}/manual-print.pdf`, format: "Letter", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  // upload with no reader running
  await page.getByRole("button", { name: /Closet Necromancer/ }).click();
  await page.locator('input[type="file"]').setInputFiles("apps/closet-necromancer/public/samples/witch-stairs.jpg");
  await page.getByText("I can't reach a reader").waitFor({ timeout: 10000 });
  await page.screenshot({ path: `${OUT}/desktop-7-upload-no-reader.png`, fullPage: true });
  results.push({ upload: "friendly message shown" });
  await ctx.close();
}
await browser.close();
writeFileSync(`${OUT}/drive-results.json`, JSON.stringify({ url: URL, results, errors }, null, 2));
console.log(JSON.stringify({ results, errors }, null, 2));
