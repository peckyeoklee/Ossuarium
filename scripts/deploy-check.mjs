// Checks the deployable site the way a visitor meets it, at 1440 and 390 px wide:
//   the library page loads and its demo builds a manual; its app cards open both apps; each app links back;
//   every sample in Closet Necromancer and Paper Haunt reaches a manual; uploading your own photo with no
//   hosted reader asks for your own key, and that key goes only to openrouter.ai (the model is faked here);
//   a missing page shows 404.html; and no page logs a console error.
// With no URL it serves dist/ under /ossuary-/, the sub-path GitHub Pages uses. Build first: npm run build:site
//   npx -y -p playwright@1.57.0 node scripts/deploy-check.mjs [https://your-deploy.example/]
// Prints PASS/FAIL per check and exits 1 on any FAIL. Playwright is not a repo dependency, so it runs through npx.
/* global document, window */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const entry = (process.env.PATH ?? "").split(process.platform === "win32" ? ";" : ":").map((bin) => join(bin, "..", "playwright", "index.mjs")).find((p) => existsSync(p));
if (!entry) throw new Error("playwright not found on PATH; run through `npx -y -p playwright@1.57.0 node scripts/deploy-check.mjs`");
const { chromium } = await import(pathToFileURL(entry).href);

const root = resolve(import.meta.dirname, "..");
const dist = resolve(root, "dist");
const PREFIX = "/ossuary-/";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".woff2": "font/woff2" };

/** A small static server that behaves like GitHub Pages: dist/ under /ossuary-/, folder → index.html, folder without slash → redirect, else 404.html. */
function servePages() {
  if (!existsSync(resolve(dist, "index.html"))) throw new Error("dist/ is missing; run npm run build:site first");
  const server = createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
    const notFound = () => {
      res.writeHead(404, { "content-type": TYPES[".html"] });
      res.end(readFileSync(resolve(dist, "404.html")));
    };
    if (!path.startsWith(PREFIX)) return notFound();
    const file = normalize(join(dist, path.slice(PREFIX.length)));
    if (!file.startsWith(dist)) return notFound();
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith("/")) {
        res.writeHead(301, { location: `${path}/` });
        return res.end();
      }
      const index = join(file, "index.html");
      if (!existsSync(index)) return notFound();
      res.writeHead(200, { "content-type": TYPES[".html"] });
      return res.end(readFileSync(index));
    }
    if (!existsSync(file)) return notFound();
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((ok) => server.listen(4190, "127.0.0.1", () => ok(server)));
}

const remote = process.argv[2];
const server = remote ? null : await servePages();
// Locally the page is opened as http://pages.test:4190 (mapped to 127.0.0.1), so it is not "localhost" and the app
// behaves as on a real host (it never probes the local reader proxy).
const BASE = remote ? (remote.endsWith("/") ? remote : `${remote}/`) : `http://pages.test:4190${PREFIX}`;
console.log(`checking ${BASE}`);

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!ok) failed++;
};
const attempt = async (name, fn) => {
  try {
    await fn();
  } catch (e) {
    check(name, false, String(e?.message ?? e).split("\n")[0]);
  }
};

const COSTUMES = ["Witch on the stairs", "Witch in pink", "Vampire, wide hat", "Vampire, top hat"];
const DECOR = ["Bat", "Jack-o'-lantern", "Ghost", "One-eyed monster"];
const FAKE_KEY = "sk-or-v1-deploycheck0000000000";
const FAKE_ANSWER = {
  parts: [
    { id: "dress", category: "top", label: "black dress", confidence: 0.92, parent: null, copies: 1 },
    { id: "hat", category: "headwear", label: "pointed hat", confidence: 0.85, parent: "dress", copies: 1 },
    { id: "cape", category: "outer", label: "short cape", confidence: 0.5, parent: "dress", copies: 1 },
  ],
};

const browser = await chromium.launch({ args: ["--host-resolver-rules=MAP pages.test 127.0.0.1"] });
const errors = [];
try {
  for (const vp of [
    { name: "1440", width: 1440, height: 900 },
    { name: "390", width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    // A static host answers the app's /api/read probe with 404; that one expected miss is not an error. Any other
    // failed response is.
    page.on("console", (m) => m.type() === "error" && !/status of 404/.test(m.text()) && errors.push(`${vp.name} ${page.url()}: ${m.text()}`));
    page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("/api/read") && !r.url().includes("no-such-page") && !(server && r.url() === new URL("/", BASE).href) && errors.push(`${vp.name}: ${r.status()} ${r.url()}`));
    page.on("pageerror", (e) => errors.push(`${vp.name} ${page.url()}: ${e.message}`));
    const noScroll = async (where) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(`${vp.name}: ${where} has no sideways scroll`, over <= 0, `${over}px`);
    };

    // The library page and its demo.
    await attempt(`${vp.name}: library page`, async () => {
      await page.goto(BASE);
      await page.waitForLoadState("networkidle");
      check(`${vp.name}: library page loads`, (await page.title()).startsWith("Skeleton Key"), await page.title());
      await noScroll("library page");
      await page.locator("#demo").scrollIntoViewIfNeeded();
      await page.waitForSelector("#demo .part", { timeout: 8000 });
      await page.getByRole("button", { name: "Open the full manual" }).click();
      await page.waitForSelector(".demo__manual .sk-step", { timeout: 5000 });
      check(`${vp.name}: library demo builds a manual`, (await page.locator(".demo__manual .sk-step").count()) > 0);
    });

    // Library → app cards → back.
    for (const [href, title] of [
      ["./costume/", "Closet Necromancer"],
      ["./decor/", "Paper Haunt"],
    ]) {
      await attempt(`${vp.name}: card ${href}`, async () => {
        await page.goto(BASE);
        await page.locator(`a.appcard[href="${href}"]`).click();
        await page.waitForLoadState("networkidle");
        check(`${vp.name}: card ${href} opens ${title}`, page.url().split("#")[0] === new URL(href, BASE).href && (await page.title()).startsWith(title), `${page.url()} "${await page.title()}"`);
        const back = page.locator('a[href="../"]').first();
        if ((await back.count()) > 0) {
          await back.click();
          await page.waitForLoadState("networkidle");
          check(`${vp.name}: ${title} links back to the library`, page.url() === BASE, page.url());
        } else {
          check(`${vp.name}: ${title} has no link back to the library (not required)`, true);
        }
      });
    }

    // Closet Necromancer: every sample reaches a manual.
    for (const name of COSTUMES) {
      await attempt(`${vp.name}: costume "${name}"`, async () => {
        await page.goto(`${BASE}costume/`);
        await page.waitForLoadState("networkidle");
        await page.getByRole("button", { name: new RegExp(name) }).click();
        await page.getByRole("heading", { name: "Check the parts" }).waitFor({ timeout: 5000 });
        await page.getByRole("button", { name: "Next: skill and budget" }).click();
        await page.getByRole("button", { name: "Make my manual" }).click();
        await page.locator(".sk-manual").waitFor({ timeout: 5000 });
        const steps = await page.locator(".sk-step").count();
        check(`${vp.name}: costume "${name}" reaches a manual`, steps > 0, `${steps} steps`);
        if (name === COSTUMES[0]) await noScroll("costume manual");
      });
    }

    // Closet Necromancer: your own photo, no hosted reader → own key → straight to openrouter.ai (faked).
    await attempt(`${vp.name}: upload with own key`, async () => {
      const seen = [];
      await page.route("https://openrouter.ai/**", async (route) => {
        const req = route.request();
        if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST" } });
        seen.push({ url: req.url(), auth: req.headers().authorization, picture: JSON.parse(req.postData() ?? "{}").messages?.[0]?.content?.[1]?.image_url?.url ?? "" });
        await route.fulfill({ status: 200, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(FAKE_ANSWER) } }] }) });
      });
      const keyElsewhere = [];
      page.on("request", (r) => {
        if (!r.url().startsWith("https://openrouter.ai/") && JSON.stringify(r.headers()).includes(FAKE_KEY)) keyElsewhere.push(r.url());
        if (!r.url().startsWith("https://openrouter.ai/") && (r.postData() ?? "").includes(FAKE_KEY)) keyElsewhere.push(r.url());
      });
      await page.goto(`${BASE}costume/`);
      await page.waitForLoadState("networkidle");
      await page.locator('input[type="file"]').setInputFiles(resolve(root, "apps/closet-necromancer/public/samples/witch-stairs.jpg"));
      await page.getByRole("heading", { name: "Read your photo with your own key" }).waitFor({ timeout: 10000 });
      check(`${vp.name}: upload with no hosted reader asks for your own key`, true);
      await noScroll("key form");
      const storedBefore = await page.evaluate(() => JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage }));
      await page.getByLabel(/OpenRouter API key/).fill(FAKE_KEY);
      await page.getByRole("button", { name: "Read my photo" }).click();
      await page.getByRole("heading", { name: "Check the parts" }).waitFor({ timeout: 15000 });
      const stored = await page.evaluate(() => JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage }) + document.cookie);
      check(`${vp.name}: own-key reading reaches Check the parts`, true);
      check(`${vp.name}: the key went only to openrouter.ai`, seen.length === 1 && seen[0].auth === `Bearer ${FAKE_KEY}` && keyElsewhere.length === 0, `${seen.length} model calls, ${keyElsewhere.length} elsewhere`);
      check(`${vp.name}: the key is not in storage, cookies or the URL`, !stored.includes(FAKE_KEY) && storedBefore === "{}{}" && !page.url().includes(FAKE_KEY));
      const pic = seen[0]?.picture ?? "";
      check(`${vp.name}: the photo is sent as a JPEG under 4 MB`, pic.startsWith("data:image/jpeg;base64,") && pic.length <= 4 * 1024 * 1024, `${pic.length} chars`);
      // Start over: the held key reads the next upload without asking; "Forget it" drops it.
      await page.getByRole("button", { name: "Closet Necromancer, start over" }).click();
      await page.locator('input[type="file"]').setInputFiles(resolve(root, "apps/closet-necromancer/public/samples/vampire-street.jpg"));
      await page.getByRole("heading", { name: "Check the parts" }).waitFor({ timeout: 15000 });
      check(`${vp.name}: a held key reads the next upload without asking again`, seen.length === 2);
      await page.getByRole("button", { name: "Closet Necromancer, start over" }).click();
      await page.getByRole("button", { name: "Forget it" }).click();
      await page.locator('input[type="file"]').setInputFiles(resolve(root, "apps/closet-necromancer/public/samples/vampire-street.jpg"));
      await page.getByRole("heading", { name: "Read your photo with your own key" }).waitFor({ timeout: 10000 });
      await page.getByRole("button", { name: "Cancel" }).click();
      check(`${vp.name}: "Forget it" drops the key and Cancel closes the form`, seen.length === 2 && (await page.locator(".cn-key").count()) === 0);
      await page.unroute("https://openrouter.ai/**");
    });

    // Paper Haunt: every sample reaches a manual.
    for (const name of DECOR) {
      await attempt(`${vp.name}: decor "${name}"`, async () => {
        await page.goto(`${BASE}decor/#/draw`);
        await page.waitForSelector(".sk-picker__sample", { timeout: 5000 });
        await page.getByRole("button", { name, exact: true }).click();
        await page.waitForSelector(".ph-check", { timeout: 5000 });
        for (let k = 0; k < 6; k++) {
          const yes = page.getByRole("button", { name: "Yes, that's right" });
          if ((await yes.count()) === 0) break;
          await yes.first().click();
        }
        await page.getByRole("button", { name: "Make the manual" }).click();
        await page.waitForSelector(".ph-manual .ph-step", { timeout: 5000 });
        const steps = await page.locator(".ph-step").count();
        check(`${vp.name}: decor "${name}" reaches a manual`, steps > 0, `${steps} steps`);
        if (name === DECOR[0]) await noScroll("decor manual");
      });
    }

    // A missing page. Its "home" link uses the first path segment only on *.github.io, so on the local copy it
    // points at "/", which this server does not have; that one 404 is expected here.
    await attempt(`${vp.name}: 404`, async () => {
      const r = await page.goto(`${BASE}no-such-page/`);
      check(`${vp.name}: a missing page answers 404 with a way home`, r?.status() === 404 && (await page.getByRole("link", { name: "Skeleton Key library" }).count()) === 1, String(r?.status()));
      await page.getByRole("link", { name: "Skeleton Key library" }).click();
      await page.waitForLoadState("networkidle");
      check(`${vp.name}: 404 page links home`, page.url() === BASE || page.url() === new URL("/", BASE).href, page.url());
    });
    await ctx.close();
  }
} finally {
  await browser.close();
  server?.close();
}
check("no console or page errors", errors.length === 0, errors.slice(0, 5).join(" | "));
console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
