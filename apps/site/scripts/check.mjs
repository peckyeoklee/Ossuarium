/* global console, document, window, navigator, getComputedStyle */
// End-to-end check and screenshots of the built library page. Playwright is not a repo dependency; run it through npx:
//   npx vite build apps/site --outDir /tmp/site-dist --emptyOutDir
//   npx vite preview apps/site --outDir /tmp/site-dist --port 4176 &
//   npx -y -p playwright@1.57.0 node apps/site/scripts/check.mjs [http://localhost:4176/]
// Writes apps/site/screenshots/*.png and prints PASS/FAIL per check; exits 1 on any FAIL.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "screenshots");
const url = process.argv[2] ?? "http://localhost:4176/";

const entry = (process.env.PATH ?? "")
  .split(":")
  .map((bin) => join(bin, "..", "playwright", "index.mjs"))
  .find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node ...`");
const { chromium } = await import(pathToFileURL(entry).href);

mkdirSync(out, { recursive: true });
let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failed++;
};
const settle = async (page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
};
const shot = async (page, selector, name) => {
  await page.addStyleTag({ content: ".top { position: static !important; }" });
  const el = page.locator(selector).first();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await el.screenshot({ path: join(out, name) });
};

const browser = await chromium.launch();
const errors = [];
try {
  for (const vp of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`${vp.name}: ${e.message}`));
    page.on("console", (m) => m.type() === "error" && errors.push(`${vp.name} console: ${m.text()}`));
    await page.goto(url);
    await settle(page);

    // hero: real engine drawing
    const heroSolids = await page.locator(".hero .sheet__art [data-part]").count();
    check(`${vp.name}: hero drawing has the birdhouse's solids`, heroSolids >= 6, `${heroSolids} solids`);
    await page.screenshot({ path: join(out, `${vp.name}-hero.png`) });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vp.name}: no horizontal page scroll`, overflow <= 0, `${overflow}px`);

    // Try it scrolls to the demo and plays
    await page.getByRole("link", { name: "Try it" }).click();
    await page.waitForTimeout(1200);
    const demoTop = await page.locator("#demo").evaluate((el) => el.getBoundingClientRect().top);
    check(`${vp.name}: Try it scrolls to the demo`, Math.abs(demoTop) < 120, `top ${Math.round(demoTop)}`);
    await page.waitForSelector(".part");
    const rows = await page.locator(".part").count();
    check(`${vp.name}: parts appear after reading`, rows === 6, `${rows} rows`);
    const waiting = await page.locator(".part--waiting").count();
    check(`${vp.name}: the 0.40 hook waits for confirmation`, waiting === 1);
    const hookFaded = await page.locator(".part--waiting .part__name").evaluate((el) => Number(getComputedStyle(el).opacity));
    check(`${vp.name}: waiting part is faded`, hookFaded < 1, `opacity ${hookFaded}`);
    const q = await page.locator(".part--waiting .part__q").textContent();
    check(`${vp.name}: waiting part shows "?"`, q?.trim() === "?");

    // the player builds the manual step by step
    await page.waitForFunction(() => /Step [2-9] of/.test(document.querySelector(".player__count")?.textContent ?? ""), null, { timeout: 6000 });
    check(`${vp.name}: the player advances on its own`, true);
    await shot(page, ".demo__grid", `${vp.name}-demo.png`);
    await page.getByRole("button", { name: "Open the full manual" }).click();
    await page.waitForSelector(".demo__manual .sk-step");
    const stepsBefore = await page.locator(".demo__manual .sk-step").count();
    await page.getByRole("button", { name: "Confirm Hanging hook" }).click();
    await page.waitForTimeout(300);
    const stepsAfter = await page.locator(".demo__manual .sk-step").count();
    check(`${vp.name}: confirming the hook adds its step`, stepsAfter === stepsBefore + 1, `${stepsBefore} → ${stepsAfter}`);
    const count = await page.locator(".player__count").textContent();
    check(`${vp.name}: player jumps to the hook's step`, count === `Step ${stepsAfter} of ${stepsAfter}`, count ?? "");
    await shot(page, ".demo__grid", `${vp.name}-demo-confirmed.png`);

    // exactly 0.6 passes: the pole sample's perch
    await page.getByRole("button", { name: /Birdhouse on a pole/ }).click();
    await page.waitForFunction(() => document.querySelectorAll(".part").length === 6, null, { timeout: 4000 });
    const perch = await page.locator(".part", { hasText: "Perch" }).getAttribute("class");
    check(`${vp.name}: a part at exactly 0.60 is counted`, perch === "part", perch ?? "");
    const perchNum = await page.locator(".part", { hasText: "Perch" }).locator(".part__num").textContent();
    check(`${vp.name}: the pole perch reads 0.60`, perchNum === "0.60");

    // skill changes the decision
    const totalAt3 = await page.locator(".verdict__total").textContent();
    await page.locator(".skill__opt").nth(4).click();
    await page.waitForTimeout(150);
    const totalAt5 = await page.locator(".verdict__total").textContent();
    check(`${vp.name}: skill 5 changes the total`, totalAt3 !== totalAt5, `${totalAt3} → ${totalAt5}`);

    await shot(page, ".demo__manual", `${vp.name}-manual.png`);
    // price popover
    const info = page.locator(".demo__manual .sk-priceinfo__btn").first();
    await info.click();
    check(`${vp.name}: price ⓘ opens`, await page.locator(".demo__manual .sk-priceinfo__pop:not([hidden])").count() === 1);
    await page.keyboard.press("Escape");

    // sections
    for (const [sel, name] of [
      ["#pipeline", "pipeline"],
      ["#write-a-pack", "write-a-pack"],
      ["#api", "api"],
      ["#conformance", "conformance"],
      ["#apps", "apps"],
      [".foot", "footer"],
    ]) {
      await shot(page, sel, `${vp.name}-${name}.png`);
    }

    const pipeline = await page.locator(".pipeline__body h3").allTextContents();
    check(`${vp.name}: 8 pipeline steps in order`, pipeline.join(" → ") === "Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict", pipeline.join(", "));
    const lawIds = await page.locator(".laws code").count();
    check(`${vp.name}: conformance lists the laws`, lawIds >= 20, `${lawIds} ids`);
    const empty = await page.locator(".laws li span:empty").count();
    check(`${vp.name}: every law has a description`, empty === 0, `${empty} empty`);
    const cards = await page.locator(".appcard").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    check(`${vp.name}: app cards link to ./costume/ and ./decor/`, cards.join(",") === "./costume/,./decor/", cards.join(","));

    // copy buttons: the code tab and a command
    await page.locator("#write-a-pack").scrollIntoViewIfNeeded();
    await page.getByRole("tab", { name: /options\.ts/ }).click();
    await page.locator("#write-a-pack .code__bar .copy").click();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    check(`${vp.name}: copy button copies options.ts`, clip.includes("export function options("), `${clip.length} chars`);
    check(`${vp.name}: copy button says Copied`, (await page.locator("#write-a-pack .code__bar .copy").textContent())?.includes("Copied") === true);
    await page.locator(".hero .cmd .copy").click();
    check(`${vp.name}: command copy`, (await page.evaluate(() => navigator.clipboard.readText())) === "npm run new-pack lantern");

    // tabs by keyboard
    await page.getByRole("tab", { name: /options\.ts/ }).focus();
    await page.keyboard.press("ArrowRight");
    const sel = await page.locator('[role="tab"][aria-selected="true"]').textContent();
    check(`${vp.name}: ArrowRight moves to the next tab`, sel?.startsWith("instruct.ts") === true, sel ?? "");

    if (vp.name === "desktop") {
      // keyboard focus: tab from the top, every stop has a visible ring
      await page.goto(url);
      await settle(page);
      const stops = [];
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press("Tab");
        stops.push(
          await page.evaluate(() => {
            const el = document.activeElement;
            const cs = el ? getComputedStyle(el) : null;
            const ring = cs ? cs.boxShadow !== "none" || (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px") : false;
            return { tag: el?.tagName, text: (el?.textContent ?? "").trim().slice(0, 24), ring };
          }),
        );
      }
      const noRing = stops.filter((s) => !s.ring);
      check("desktop: first 14 tab stops show a focus ring", noRing.length === 0, noRing.map((s) => `${s.tag} "${s.text}"`).join("; "));
      console.log("  tab order:", stops.map((s) => s.text || s.tag).join(" | "));
      await page.getByRole("link", { name: "Try it" }).focus();
      await page.screenshot({ path: join(out, "desktop-focus.png"), clip: { x: 0, y: 0, width: 1440, height: 900 } });
      await page.screenshot({ path: join(out, "desktop-full.png"), fullPage: true });
    } else {
      await page.screenshot({ path: join(out, "mobile-full.png"), fullPage: true });
    }
    await ctx.close();
  }

  // reduced motion: no autoplay, demo still complete
  const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const page = await rm.newPage();
  await page.goto(url);
  await settle(page);
  await page.getByRole("link", { name: "Try it" }).click();
  await page.waitForTimeout(400);
  check("reduced motion: parts show at once", (await page.locator(".part").count()) === 6);
  await page.waitForTimeout(1800);
  check("reduced motion: player does not autoplay", (await page.locator(".player__count").textContent()) === "Step 1 of 5");
  await rm.close();
} finally {
  await browser.close();
}
check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
