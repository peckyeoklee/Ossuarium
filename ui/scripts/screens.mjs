/* global console, document, window, getComputedStyle */
// Screenshots of the built UI preview. Playwright is not a repo dependency; run it through npx:
//   npm run ui:build && npx vite preview ui/preview --port 4180 &
// Writes ui/screenshots/*.png, including primitives.png (the Primitives gallery at 2x) and manual-<id>.png (each
// fixture manual's steps at 2x). Set SK_REVIEW=<dir> to also save each manual's cover and In the box there.
//   npx -y -p playwright@1.57.0 node ui/scripts/screens.mjs [http://localhost:4180/]
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "screenshots");
const url = process.argv[2] ?? "http://localhost:4180/";

// npx puts <cache>/node_modules/.bin on PATH; load playwright from the sibling package.
const entry = (process.env.PATH ?? "")
  .split(":")
  .map((bin) => join(bin, "..", "playwright", "index.mjs"))
  .find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node ...`");
const { chromium } = await import(pathToFileURL(entry).href);

mkdirSync(out, { recursive: true });
let failed = 0;
const check = (name, ok) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) failed++;
};
const browser = await chromium.launch();
const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
};

try {
  // desktop, full page
  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desk.goto(url);
  await settle(desk);
  await desk.screenshot({ path: join(out, "preview-desktop.png"), fullPage: true });

  await desk.addStyleTag({ content: ".pv-bar { position: static !important; }" }); // keep the sticky bar out of element shots
  await desk.locator(".sk-steps").screenshot({ path: join(out, "manual-steps.png") });

  // the price popover open, and the manual in the other two accents
  await desk.locator(".sk-tile .sk-priceinfo__btn").last().click();
  await desk.waitForTimeout(400);
  const tile = desk.locator(".sk-box");
  await tile.screenshot({ path: join(out, "manual-in-the-box-popover.png") });
  // checks: the popover opens with aria-expanded, Escape closes it and returns focus to the ⓘ
  const btn = desk.locator(".sk-tile .sk-priceinfo__btn").last();
  check("ⓘ sets aria-expanded=true when open", (await btn.getAttribute("aria-expanded")) === "true");
  check("popover is visible when open", await desk.locator(".sk-tile .sk-priceinfo__pop").last().isVisible());
  const popBox = await desk.locator(".sk-tile .sk-priceinfo__pop").last().boundingBox();
  const sheetBox = await desk.locator(".sk-box").boundingBox();
  check(
    `popover stays on the sheet (x ${Math.round(popBox?.x ?? -1)}..${Math.round((popBox?.x ?? 0) + (popBox?.width ?? 0))})`,
    !!popBox && !!sheetBox && popBox.x >= sheetBox.x && popBox.x + popBox.width <= sheetBox.x + sheetBox.width,
  );
  await desk.keyboard.press("Escape");
  check("Escape closes the popover", (await btn.getAttribute("aria-expanded")) === "false");
  check("Escape returns focus to the ⓘ", await btn.evaluate((el) => el === document.activeElement));
  await btn.focus();
  await desk.keyboard.press("Enter");
  check("Enter on the ⓘ opens it from the keyboard", (await btn.getAttribute("aria-expanded")) === "true");
  await desk.mouse.click(5, 5);
  check("a click outside closes it", (await btn.getAttribute("aria-expanded")) === "false");
  for (const accent of ["candle", "pumpkin"]) {
    await desk.locator(`.pv-accent[data-accent="${accent}"]`).click();
    await desk.waitForTimeout(100);
    await desk.locator(".sk-cover").screenshot({ path: join(out, `manual-cover-${accent}.png`) });
  }
  await desk.locator(".pv-accent[data-accent=\"pumpkin\"]").click();
  await desk.evaluate(() => window.scrollTo(0, 0));
  await desk.screenshot({ path: join(out, "preview-desktop-pumpkin-top.png") });

  // the primitives gallery at 2x, so line weights and facets can be checked
  const prim = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  await prim.goto(url);
  await settle(prim);
  await prim.addStyleTag({ content: ".pv-bar { position: static !important; }" });
  await prim.locator("#primitives").screenshot({ path: join(out, "primitives.png") });
  const drawn = await prim.locator("#primitives .sk-iso polygon.sk-iso__face").count();
  check(`primitives gallery draws faces (${drawn})`, drawn > 0);
  await prim.locator("#manual .sk-steps").screenshot({ path: join(out, "manual-steps-2x.png") });

  // every fixture manual's steps at 2x: real engine output for the preview pack's samples
  for (const id of ["bat", "pumpkin", "ghost", "witch-hat"]) {
    await prim.locator(`.pv-switch__opt[data-manual="${id}"]`).click();
    await prim.waitForTimeout(150);
    check(`switcher shows the ${id} manual`, (await prim.locator(`.pv-switch__opt[data-manual="${id}"]`).getAttribute("aria-checked")) === "true");
    await prim.locator("#manual .sk-steps").screenshot({ path: join(out, `manual-${id}.png`) });
    if (process.env.SK_REVIEW) {
      await prim.locator("#manual .sk-cover").screenshot({ path: join(process.env.SK_REVIEW, `cover-${id}.png`) });
      await prim.locator("#manual .sk-box").screenshot({ path: join(process.env.SK_REVIEW, `box-${id}.png`) });
    }
  }
  await prim.locator('.pv-switch__opt[data-manual="bat"]').click();

  // mobile, full page
  const mob = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mob.goto(url);
  await settle(mob);
  await mob.screenshot({ path: join(out, "preview-mobile.png"), fullPage: true });
  const overflow = await mob.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`no horizontal scroll at 390px (overflow ${overflow}px)`, overflow <= 0);

  // print: white A4 pages
  const pr = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  await pr.goto(url);
  await settle(pr);
  await pr.emulateMedia({ media: "print" });
  check("print hides the dark UI", !(await pr.locator(".pv-bar").isVisible()) && !(await pr.locator(".sk-manual__toolbar").isVisible()));
  check("print uses a white page", (await pr.evaluate(() => getComputedStyle(document.body).backgroundColor)) === "rgb(255, 255, 255)");
  await pr.pdf({ path: join(out, "manual-print.pdf"), format: "A4", printBackground: true });
  await pr.screenshot({ path: join(out, "manual-print.png"), fullPage: true });
  console.log(`saved to ${out}`);
  if (failed) throw new Error(`${failed} check(s) failed`);
} finally {
  await browser.close();
}
