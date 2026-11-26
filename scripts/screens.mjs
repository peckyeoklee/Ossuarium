import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EDGE = process.env.EDGE ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const APP = process.argv[2] ?? "http://localhost:4173/";
const OUT = process.argv[3] ?? "docs/demo/screens";
const PORT = 9400 + Math.floor(Math.random() * 500);
mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = spawn(EDGE, [
  "--headless",
  "--disable-gpu",
  "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${join(tmpdir(), `papercraft-screens-${Date.now()}`)}`,
  "about:blank",
]);

let target;
for (let i = 0; i < 40 && !target; i++) {
  await wait(250);
  try {
    target = (await (await fetch(`http://localhost:${PORT}/json/list`)).json()).find((t) => t.type === "page");
  } catch {}
}
if (!target) throw new Error(`no browser on port ${PORT}`);

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
const pending = new Map();
const pageErrors = [];
let nextId = 0;
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.method === "Runtime.exceptionThrown") pageErrors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(`${expression}: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
  return r.result.value;
};
const finish = async (code) => {
  await send("Browser.close").catch(() => {});
  ws.close();
  browser.kill();
  process.exit(code);
};
process.on("uncaughtException", async (e) => {
  console.error("FAILED:", e.message);
  await finish(1);
});

const viewport = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
const open = async (hash, width = 1280, height = 900) => {
  await viewport(width, height);
  await send("Page.navigate", { url: `${APP}?run=${Date.now()}${hash}` });
  await wait(1200);
};
const shot = async (name, full = false) => {
  const params = { format: "png" };
  if (full) {
    const { cssContentSize, cssLayoutViewport } = await send("Page.getLayoutMetrics");
    params.captureBeyondViewport = true;
    params.clip = { x: 0, y: 0, width: cssLayoutViewport.clientWidth, height: Math.ceil(cssContentSize.height), scale: 1 };
  }
  const { data } = await send("Page.captureScreenshot", params);
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
  console.log(`wrote ${join(OUT, `${name}.png`)}`);
};
const click = async (text) => {
  const found = await evaluate(
    `(() => { const b = [...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)})); if (!b || b.disabled) return false; b.click(); return true; })()`,
  );
  if (!found) throw new Error(`no enabled button "${text}"`);
  await wait(400);
};
const text = (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`);
const shotOf = async (selector, name) => {
  const clip = await evaluate(
    `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, scale: 1 }; })()`,
  );
  const { data } = await send("Page.captureScreenshot", { format: "png", clip, captureBeyondViewport: true });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
  console.log(`wrote ${join(OUT, `${name}.png`)}`);
};
const reduceMotion = (on) =>
  send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: on ? "reduce" : "no-preference" }] });
const model = () => evaluate(`document.querySelector(".paper-model svg")?.innerHTML ?? ""`);
const modelFaces = () => evaluate(`document.querySelectorAll(".paper-model polygon").length`);
async function dragModel(dx, dy) {
  const c = await evaluate(`(() => { const r = document.querySelector(".paper-model svg").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", ...c, button: "left", buttons: 1, clickCount: 1 });
  for (let i = 1; i <= 10; i++) await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: c.x + (dx * i) / 10, y: c.y + (dy * i) / 10, button: "left", buttons: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: c.x + dx, y: c.y + dy, button: "left", buttons: 0, clickCount: 1 });
  await wait(100);
}

async function stroke(points) {
  const box = await evaluate(`(() => { const r = document.querySelector("canvas").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
  const at = ([x, y]) => ({ x: box.x + (x / 600) * box.w, y: box.y + (y / 800) * box.h });
  const [first, ...rest] = points.map(at);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", ...first, button: "left", buttons: 1, clickCount: 1 });
  for (const p of rest) await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...p, button: "left", buttons: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...rest.at(-1), button: "left", buttons: 0, clickCount: 1 });
  await wait(50);
}
const loop = (pts) => [...pts, pts[0]];
const rect = (x, y, w, h) => loop([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const ellipse = (cx, cy, rx, ry, n = 28) =>
  Array.from({ length: n + 1 }, (_, i) => [cx + rx * Math.cos((i / n) * 2 * Math.PI), cy + ry * Math.sin((i / n) * 2 * Math.PI)]);
const tiers = () =>
  evaluate(`[...document.querySelectorAll(".part-row")].map((r) => r.querySelector(".part-name").textContent + "=" + r.querySelector(".tier").textContent).join(", ")`);

await send("Network.enable");
await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Page.enable");
await send("Runtime.enable");
await reduceMotion(true);

await open("#/draw?sample=bat-winged-box");
await shot("draw");
await open("#/draw", 820, 1180);
await shot("draw-tablet");
await open("#/check?sample=one-eyed-blob");
await shot("check");
for (const lesson of [40, 12]) {
  await open(`#/plan?sample=bat-winged-box&lesson=${lesson}`);
  console.log(`seeded plan @${lesson} min: ${await text(".verdict h2")} | ${await tiers()}`);
  await shot(lesson === 40 ? "plan" : "plan-12-min", true);
}
await open("#/print?sample=bat-winged-box");
console.log(`seeded print pages: ${await evaluate(`document.querySelectorAll(".page").length`)}`);
await shot("print", true);

const SEEDED = ["one-eyed-blob", "bat-winged-box", "long-tailed-lizard"];
for (const id of SEEDED) {
  await open(`#/plan?sample=${id}`);
  console.log(`3D ${id}: ${await text(".verdict h2")} | ${await tiers()} | ${await modelFaces()} faces painted`);
  await shotOf(".paper-model", `plan-3d-${id}`);
}
await open("#/plan?sample=one-eyed-blob&lesson=14");
console.log(`3D one-eyed-blob @14 min: ${await tiers()} | ${await modelFaces()} faces painted`);
await shotOf(".paper-model", "plan-3d-short");
await open("#/plan?sample=bat-winged-box");
const facing = await model();
await dragModel(150, 40);
console.log(`3D turns when dragged: ${(await model()) !== facing}`);
await shotOf(".paper-model", "plan-3d-turned");
await reduceMotion(false);
await wait(300);
const spinA = await model();
await wait(800);
console.log(`3D turns on its own: ${(await model()) !== spinA}`);
await reduceMotion(true);
await wait(300);
const stillA = await model();
await wait(800);
console.log(`3D holds still with reduced motion: ${(await model()) === stillA}`);

await open("#/draw");
await click("Body");
await stroke(rect(220, 330, 160, 300));
await click("Head");
await stroke(ellipse(300, 240, 90, 70));
await click("Horn");
await stroke(loop([[230, 190], [270, 175], [225, 100]]));
await stroke(loop([[330, 175], [370, 190], [375, 100]]));
await click("Arm");
await stroke(rect(60, 400, 155, 42));
await click("Leg");
await stroke(rect(235, 640, 50, 90));
await stroke(rect(315, 640, 50, 90));
await click("Pen");
await stroke(ellipse(270, 230, 10, 10, 10));
await stroke(ellipse(330, 230, 10, 10, 10));
await stroke([[265, 275], [300, 290], [335, 275]]);
await shot("draw-own");

await click("Next: check my monster");
console.log(`own chips: ${await evaluate(`[...document.querySelectorAll(".chip")].map((c) => c.textContent + (c.classList.contains("is-unsure") ? " (faded)" : "")).join(", ")`)}`);
console.log(`own plan button: ${await evaluate(`(() => { const b = document.querySelector(".steps-nav .primary"); return b.textContent + (b.disabled ? " [disabled]" : ""); })()`)}`);
await shot("check-unsure");
await click("Yes, that's right");
console.log(`own plan button before the view answer: ${await evaluate(`(() => { const b = document.querySelector(".steps-nav .primary"); return b.textContent + (b.disabled ? " [disabled]" : ""); })()`)}`);
await click("Looking at me");
await click("Make the lesson plan");
await wait(600);
console.log(`own plan @40 min: ${await text(".verdict h2")} | ${await tiers()}`);
const ownModel = await model();
await evaluate(`document.querySelector("input[type=range]").focus()`);
for (let i = 0; i < 28; i++) await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "ArrowLeft", code: "ArrowLeft", windowsVirtualKeyCode: 37 });
await evaluate(`document.activeElement.blur()`);
await wait(400);
console.log(`own plan @${(await text(".control output")).trim()}: ${await text(".verdict h2")} | ${await tiers()}`);
console.log(`own 3D follows the lesson slider: ${(await model()) !== ownModel}`);
await evaluate(`[...document.querySelectorAll(".part-row")].find((r) => r.textContent.includes("Horn 1")).click()`);
await wait(300);
console.log(`own explain: ${await evaluate(`[...document.querySelectorAll(".hero-explain li")].map((li) => li.textContent).join(" / ")`)}`);
await shot("plan-own", true);

await click("Print the sheets");
await wait(600);
const pdf = await send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
writeFileSync(join(OUT, "print-own.pdf"), Buffer.from(pdf.data, "base64"));
console.log(`wrote ${join(OUT, "print-own.pdf")}`);

await click("Back to the plan");
await click("Back to the parts");
await click("Back to drawing");
await click("Start again");
await click("Horn");
await stroke(loop([[260, 300], [340, 300], [300, 180]]));
await click("Next: check my monster");
console.log(`no-body alert: ${await text(".alert")}`);
await shot("check-no-body");

if (pageErrors.length > 0) {
  console.error(`page errors:\n${pageErrors.join("\n")}`);
  await finish(1);
}
await finish(0);
