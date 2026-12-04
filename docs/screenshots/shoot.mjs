/* global console, document, window */
// Curated screenshots for the README and Devpost. Build and serve the three apps first:
//   npx vite build apps/site --outDir /tmp/sk-site --emptyOutDir && npx vite preview apps/site --outDir /tmp/sk-site --port 4271 &
//   npx vite build apps/closet-necromancer --outDir /tmp/sk-cn --emptyOutDir && npx vite preview apps/closet-necromancer --outDir /tmp/sk-cn --port 4272 &
//   npx vite build apps/paper-haunt --outDir /tmp/sk-ph --emptyOutDir && npx vite preview apps/paper-haunt --outDir /tmp/sk-ph --port 4273 &
//   npx -y -p playwright@1.57.0 node docs/screenshots/shoot.mjs
// Writes PNGs at 1x into docs/screenshots/. Convert to JPEG with `sips` if a file is too large.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const entry = (process.env.PATH ?? "")
  .split(":")
  .map((bin) => join(bin, "..", "playwright", "index.mjs"))
  .find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node ...`");
const { chromium } = await import(pathToFileURL(entry).href);

const out = dirname(fileURLToPath(import.meta.url));
mkdirSync(out, { recursive: true });
const SITE = process.env.SITE ?? "http://localhost:4271/";
const CN = process.env.CN ?? "http://localhost:4272/";
const PH = process.env.PH ?? "http://localhost:4273/";

const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
};
const errors = [];
const browser = await chromium.launch();
const newPage = async (width = 1440, height = 900, reducedMotion = "reduce") => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return page;
};
// Scroll an element to the top of the viewport (below any sticky bar) and take a viewport shot.
const viewAt = async (page, selector, name, offset = 0) => {
  await page.locator(selector).first().evaluate((el, off) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - off), offset);
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, name) });
  console.log("wrote", name);
};

try {
  // 1. Library page hero
  let page = await newPage();
  await page.goto(SITE);
  await settle(page);
  await page.screenshot({ path: join(out, "library-hero.png") });
  console.log("wrote library-hero.png");

  // 2. Library demo: Try it, confirm the hook, open the full manual
  await page.getByRole("link", { name: "Try it" }).click();
  await page.waitForSelector(".part");
  await page.getByRole("button", { name: "Confirm Hanging hook" }).click();
  await page.waitForTimeout(300);
  await viewAt(page, "#demo", "library-demo.png", 64);
  await page.getByRole("button", { name: "Open the full manual" }).click();
  await page.waitForSelector(".demo__manual .sk-step");
  await viewAt(page, ".demo__manual .sk-step", "library-demo-manual.png", 80);
  await page.context().close();

  // 3. Closet Necromancer: Witch on the stairs to the manual
  page = await newPage();
  await page.goto(CN);
  await settle(page);
  await page.screenshot({ path: join(out, "closet-pick.png") });
  console.log("wrote closet-pick.png");
  await page.getByRole("button", { name: /Witch on the stairs/ }).click();
  await page.getByRole("heading", { name: "Check the parts" }).waitFor();
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, "closet-check.png") }); // converted to closet-check.jpg (sips, quality 80)
  console.log("wrote closet-check.png");
  const keep = page.getByRole("button", { name: "Keep it" });
  if ((await keep.count()) > 0) await keep.first().click();
  await page.getByRole("button", { name: "Next: skill and budget" }).click();
  await page.getByText("Hot glue, foam, hand-sewing").click();
  await page.getByText("$100", { exact: true }).click();
  await page.getByRole("button", { name: "Make my manual" }).click();
  await page.locator(".sk-manual").waitFor();
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(out, "closet-manual.png") });
  console.log("wrote closet-manual.png");
  await viewAt(page, ".sk-step", "closet-manual-steps.png", 24);

  // 4. The printed manual as an A4 PDF. Turn page 1 into closet-print-cover.jpg with:
  //   swift docs/screenshots/pdf2png.swift docs/screenshots/closet-print.pdf /tmp/cnprint
  //   sips -s format jpeg -s formatOptions 80 --resampleWidth 900 /tmp/cnprint-1.png --out docs/screenshots/closet-print-cover.jpg
  await page.pdf({ path: join(out, "closet-print.pdf"), format: "A4", printBackground: true });
  console.log("wrote closet-print.pdf");
  await page.context().close();

  // 5. Paper Haunt: Bat to the manual with nets
  page = await newPage();
  await page.goto(`${PH}#/draw`);
  await page.waitForSelector(".sk-picker__sample");
  await settle(page);
  await page.screenshot({ path: join(out, "paper-pick.png") });
  console.log("wrote paper-pick.png");
  await page.getByRole("button", { name: "Bat", exact: true }).click();
  await page.waitForSelector(".ph-check");
  for (let k = 0; k < 5; k++) {
    const yes = page.getByRole("button", { name: "Yes, that's right" });
    if ((await yes.count()) === 0) break;
    await yes.first().click();
  }
  await page.getByRole("button", { name: "Make the manual" }).click();
  await page.waitForSelector(".ph-manual .ph-step");
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: join(out, "paper-manual.png") });
  console.log("wrote paper-manual.png");
  await viewAt(page, ".ph-step", "paper-steps.png", 24);
  if ((await page.locator(".ph-sheet").count()) > 0) await viewAt(page, ".ph-sheet", "paper-sheet.png", 24);
  await page.context().close();

  // 6. Mobile: the library hero at 390 px
  page = await newPage(390, 844);
  await page.goto(SITE);
  await settle(page);
  await page.screenshot({ path: join(out, "mobile-library-hero.png") });
  console.log("wrote mobile-library-hero.png");
  await page.context().close();
} finally {
  await browser.close();
}
if (errors.length) console.log("page errors:", errors.join(" | "));
else console.log("no page errors");
