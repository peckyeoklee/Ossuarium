/* global console, process */
// Opens the ⓘ price popover in "Change a part" and in the manual, and screenshots both.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const entry = (process.env.PATH ?? "").split(":").map((bin) => join(bin, "..", "playwright", "index.mjs")).find((p) => existsSync(p));
const { chromium } = await import(pathToFileURL(entry).href);
const OUT = "apps/closet-necromancer/screenshots";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(process.env.URL ?? "http://localhost:4174/");
await page.getByRole("button", { name: /Witch on the stairs/ }).click();
await page.getByRole("button", { name: "Next: skill and budget" }).click();
await page.getByRole("button", { name: "Make my manual" }).click();
const btn = page.locator(".cn-aside .sk-priceinfo__btn").first();
console.log("aside buttons", await page.locator(".cn-aside .sk-priceinfo__btn").count());
await btn.click();
const pop = page.locator(".cn-aside .sk-priceinfo__pop").first();
console.log("visible", await pop.isVisible());
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/desktop-6-price-popover.png` });
await page.keyboard.press("Escape");
const tile = page.locator(".sk-tile .sk-priceinfo__btn").first();
await tile.scrollIntoViewIfNeeded();
await tile.click();
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/desktop-6b-price-popover-manual.png` });
await browser.close();
