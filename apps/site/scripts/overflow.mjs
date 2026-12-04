/* global console, document, window */
// Lists elements wider than the viewport at 390 px (debug helper). Run like check.mjs.
import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
const entry = (process.env.PATH ?? "").split(":").map((b) => join(b, "..", "playwright", "index.mjs")).find((p) => existsSync(p));
const { chromium } = await import(pathToFileURL(entry).href);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Number(process.argv[3] ?? 390), height: 844 } });
await p.goto(process.argv[2] ?? "http://localhost:4176/");
await p.waitForTimeout(800);
console.log(await p.evaluate(() => {
  const w = window.innerWidth;
  return [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > w + 1).filter((el) => !(el.parentElement && el.parentElement.getBoundingClientRect().right > w + 1)).slice(0, 15).map((el) => `${el.tagName}.${el.className?.baseVal ?? el.className} right=${Math.round(el.getBoundingClientRect().right)}`).join("\n");
}));
await b.close();
