// `npm run demo [-- --skill N --budget CENTS --maxMakes N --step NAME --rules]`
// Bundles scripts/demo.ts with rolldown (already installed via vite) into .demo-build/, then runs it with node.
import { spawnSync } from "node:child_process";

const build = spawnSync("npx", ["rolldown", "scripts/demo.ts", "--format", "esm", "--platform", "node", "--file", ".demo-build/demo.mjs", "--log-level", "silent"], { stdio: ["ignore", "ignore", "inherit"] });
if (build.status !== 0) process.exit(build.status ?? 1);
const run = spawnSync(process.execPath, [".demo-build/demo.mjs", ...process.argv.slice(2)], { stdio: "inherit" });
process.exit(run.status ?? 1);
