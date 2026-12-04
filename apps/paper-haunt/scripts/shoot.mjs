// Drives the built Paper Haunt app end to end with Playwright and saves screenshots and a print PDF.
// Usage: npx -y -p playwright@1.57.0 node apps/paper-haunt/scripts/shoot.mjs [baseUrl] [outDir]
/* global console, document */
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

// npx puts <cache>/node_modules/.bin on PATH; load playwright from the sibling package.
const entry = (process.env.PATH ?? "")
  .split(":")
  .map((bin) => join(bin, "..", "playwright", "index.mjs"))
  .find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node ...`");
const { chromium } = await import(pathToFileURL(entry).href);

const base = process.argv[2] ?? "http://localhost:4175/";
const out = process.argv[3] ?? "apps/paper-haunt/screenshots";
mkdirSync(out, { recursive: true });

const SAMPLES = [
  { id: "bat", name: "Bat" },
  { id: "jack-o-lantern", name: "Jack-o'-lantern" },
  { id: "ghost", name: "Ghost" },
  { id: "one-eyed-monster", name: "One-eyed monster" },
];
const VIEWPORTS = [
  { tag: "desktop", width: 1440, height: 900 },
  { tag: "mobile", width: 390, height: 844 },
];

const browser = await chromium.launch();
const results = [];
const errors = [];
for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.tag === "mobile" ? 2 : 1 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${vp.tag}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && errors.push(`${vp.tag} console: ${m.text()}`));
  for (const [i, s] of SAMPLES.entries()) {
    await page.goto(`${base}#/draw`);
    await page.waitForSelector(".sk-picker__sample");
    await page.evaluate(() => document.fonts.ready);
    if (i === 0) {
      await page.screenshot({ path: `${out}/${vp.tag}-1-choose.png` });
      await page.screenshot({ path: `${out}/${vp.tag}-1-choose-full.png`, fullPage: true });
    }
    const t0 = Date.now();
    let clicks = 0;
    await page.getByRole("button", { name: s.name, exact: true }).click();
    clicks++;
    await page.waitForSelector(".ph-check");
    await page.screenshot({ path: `${out}/${vp.tag}-2-check-${s.id}.png`, fullPage: true });
    for (let k = 0; k < 5; k++) {
      const yes = page.getByRole("button", { name: "Yes, that's right" });
      if ((await yes.count()) === 0) break;
      await yes.first().click();
      clicks++;
    }
    await page.getByRole("button", { name: "Make the manual" }).click();
    clicks++;
    await page.waitForSelector(".ph-manual .ph-step");
    const ms = Date.now() - t0;
    results.push({ viewport: vp.tag, sample: s.id, clicks, ms, steps: await page.locator(".ph-step").count(), sheets: await page.locator(".ph-sheet").count() });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/${vp.tag}-3-make-${s.id}.png` });
    await page.screenshot({ path: `${out}/${vp.tag}-3-make-${s.id}-full.png`, fullPage: true });
    await page.locator(".ph-cover").screenshot({ path: `${out}/${vp.tag}-5-cover-${s.id}.png` });
    await page.locator(".ph-manual__intro").screenshot({ path: `${out}/${vp.tag}-5-box-${s.id}.png` });
    await page.locator(".ph-steps").screenshot({ path: `${out}/${vp.tag}-6-steps-${s.id}.png` });
    if ((await page.locator(".ph-sheet").count()) > 0) await page.locator(".ph-sheet").first().screenshot({ path: `${out}/${vp.tag}-7-sheet-${s.id}.png` });
    if (vp.tag === "desktop" && s.id === "bat") {
      await page.emulateMedia({ media: "print" });
      await page.pdf({ path: `${out}/print-${s.id}.pdf`, preferCSSPageSize: true, printBackground: true, format: "A4" });
      await page.screenshot({ path: `${out}/print-media-${s.id}.png`, fullPage: true });
      await page.emulateMedia({ media: "screen" });
    }
    // the in-the-box price popover
    if (vp.tag === "desktop" && s.id === "ghost") {
      await page.locator(".ph-box__total .sk-priceinfo__btn").click();
      await page.locator(".ph-box").screenshot({ path: `${out}/desktop-4-price-popover.png` });
    }
  }
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
console.log(errors.length ? `ERRORS:\n${errors.join("\n")}` : "no page errors");
