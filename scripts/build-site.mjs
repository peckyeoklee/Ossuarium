// Builds the deployable static site into dist/: one folder per app plus a landing page.
// Run: npm run build:site  (then deploy dist/ to any static host)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "dist");
const apps = [
  { dir: "papercraft", title: "Monster Papercraft", blurb: "A kid's monster drawing becomes a printable papercraft kit." },
  { dir: "closet-necromancer", title: "Closet Necromancer", blurb: "A costume photo becomes an own, buy, modify or build plan." },
  { dir: "ossuarium", title: "Ossuarium playground", blurb: "The shared engine, step by step, on any pack." },
];

mkdirSync(out, { recursive: true });
for (const app of apps) {
  execFileSync("npx", ["vite", "build", `apps/${app.dir}`, "--base", "./", "--outDir", resolve(out, app.dir), "--emptyOutDir"], {
    cwd: root,
    stdio: "inherit",
  });
}

const cards = apps
  .map((a) => `<a class="card" href="./${a.dir}/"><h2>${a.title}</h2><p>${a.blurb}</p></a>`)
  .join("\n      ");
writeFileSync(
  resolve(out, "index.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Ossuarium: picture in, plan out</title>
    <style>
      body { margin: 0; min-height: 100vh; background: #0d0b09; color: #ede6d3; font: 16px/1.5 system-ui, sans-serif; display: grid; place-items: center; }
      main { max-width: 760px; padding: 48px 24px; }
      h1 { font: italic 48px/1.1 Georgia, serif; margin: 0 0 8px; }
      .lede { color: #968d7b; margin: 0 0 32px; }
      .card { display: block; padding: 20px 24px; margin: 0 0 12px; border: 1px solid #2b251d; color: inherit; text-decoration: none; }
      .card:hover, .card:focus-visible { border-color: #ff6b1a; outline: none; }
      .card h2 { margin: 0 0 4px; font-size: 20px; }
      .card p { margin: 0; color: #968d7b; }
    </style>
  </head>
  <body>
    <main>
      <h1>Ossuarium</h1>
      <p class="lede">One skeleton engine, two apps. Picture in, buildable plan out.</p>
      ${cards}
    </main>
  </body>
</html>
`,
);
console.log(`Site ready in ${out}`);
