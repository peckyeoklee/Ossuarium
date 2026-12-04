// `npm run conformance [-- <pack-id>]`: runs the conformance suite (core/conformance/) for one pack or every pack.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";

const id = process.argv[2];
const packs = existsSync("packs")
  ? readdirSync("packs", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`packs/${d.name}/index.ts`)).map((d) => d.name)
  : [];

if (id && !packs.includes(id)) {
  console.error(`conformance: no pack "${id}" in packs/ (found: ${packs.join(", ") || "none"})`);
  process.exit(1);
}

let status = 0;
for (const target of id ? [id] : packs) {
  console.log(`conformance: ${target}`);
  const r = spawnSync("npx", ["vitest", "run", "core/conformance/conformance.test.ts"], { stdio: "inherit", env: { ...process.env, PACK: target }, shell: process.platform === "win32" });
  status ||= r.status ?? 1;
}
process.exit(status);
