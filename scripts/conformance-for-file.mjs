import { spawnSync } from "node:child_process";

const file = (process.argv[2] ?? "").replaceAll("\\", "/");
const match = file.match(/(?:^|\/)packs\/([^/]+)\//);
if (!match) process.exit(0);
const id = match[1];
const r = spawnSync("npm", ["run", "conformance", "--", id], { stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
