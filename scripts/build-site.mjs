// Builds the deployable static site into dist/:
//   dist/          the Skeleton Key library page (apps/site)
//   dist/costume/  Closet Necromancer (apps/closet-necromancer)
//   dist/decor/    Paper Haunt (apps/papercraft)
// Every app builds with a relative base ("./"), so dist/ works at a domain root (Vercel) or under a sub-path
// (GitHub Pages serves it at /ossuary-/). Run: npm run build:site, then deploy dist/ to any static host.
import { execFileSync } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "dist");
const builds = [
  { app: "site", to: out },
  { app: "closet-necromancer", to: resolve(out, "costume") },
  { app: "papercraft", to: resolve(out, "decor") },
];

rmSync(out, { recursive: true, force: true });
for (const b of builds) {
  // The site goes first and empties dist/; the apps then each empty only their own folder.
  execFileSync("npx", ["vite", "build", `apps/${b.app}`, "--base", "./", "--outDir", b.to, "--emptyOutDir"], { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (!existsSync(resolve(b.to, "index.html"))) throw new Error(`apps/${b.app} built no index.html`);
}

// GitHub Pages: skip Jekyll so every built file is served as is.
writeFileSync(resolve(out, ".nojekyll"), "");

// Shown by GitHub Pages (and Vercel) for a missing path. It can be served at any depth, so it finds the
// site's root from the address: the first path segment on a github.io project site, else "/".
writeFileSync(
  resolve(out, "404.html"),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Page not found: Skeleton Key</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0e0c0a; color: #ede5d3; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
      main { max-width: 34rem; padding: 3rem 1.5rem; }
      h1 { margin: 0 0 0.5rem; font: 600 1.75rem/1.2 Georgia, "Iowan Old Style", serif; }
      p { margin: 0 0 1rem; color: #a99f8d; }
      a { color: #e9dfc8; }
      a:focus-visible { outline: 2px solid #e9dfc8; outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main>
      <h1>There's no page here</h1>
      <p>The address may be mistyped, or the page has moved.</p>
      <p>
        <a id="home" href="/">Skeleton Key library</a> &middot;
        <a id="costume" href="/costume/">Closet Necromancer</a> &middot;
        <a id="decor" href="/decor/">Paper Haunt</a>
      </p>
    </main>
    <script>
      var seg = location.pathname.split("/").filter(Boolean)[0];
      var base = location.hostname.endsWith("github.io") && seg ? "/" + seg + "/" : "/";
      document.getElementById("home").href = base;
      document.getElementById("costume").href = base + "costume/";
      document.getElementById("decor").href = base + "decor/";
    </script>
  </body>
</html>
`,
);
console.log(`Site ready in ${out}: / (library), /costume/ (Closet Necromancer), /decor/ (Paper Haunt)`);
