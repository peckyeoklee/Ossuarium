/* global process */
// Screenshots each manual sheet (cover, In the box, steps) for one sample at 1440 px, for review.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const entry = (process.env.PATH ?? "").split(":").map((bin) => join(bin, "..", "playwright", "index.mjs")).find((p) => existsSync(p));
const { chromium } = await import(pathToFileURL(entry).href);
const name = process.argv[2] ?? "Vampire, wide hat";
const slug = name.toLowerCase().replace(/[^a-z]+/g, "-");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(process.env.URL ?? "http://localhost:4174/");
await page.getByRole("button", { name: new RegExp(name) }).click();
await page.getByRole("button", { name: "Next: skill and budget" }).click();
await page.getByText("Hot glue, foam, hand-sewing").click();
await page.getByRole("button", { name: "Make my manual" }).click();
const sheets = page.locator(".sk-sheet");
for (let i = 0; i < (await sheets.count()); i++) await sheets.nth(i).screenshot({ path: `apps/closet-necromancer/screenshots/sheet-${slug}-${i + 1}.png` });
await browser.close();
