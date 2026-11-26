import { spawnSync } from "node:child_process";

const id = process.argv[2];
if (!id) {
  console.error("usage: npm run conformance -- <pack-id>");
  process.exit(2);
}
const r = spawnSync("npx", ["vitest", "run", "core/conformance"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, PACK: id },
});
process.exit(r.status ?? 1);
