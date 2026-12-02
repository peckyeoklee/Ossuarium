// Stub for `npm run conformance [-- <pack-id>]`.
// The real suite (core/conformance/, run with vitest and PACK=<id>) is pack-contract task 4.
import { existsSync, readdirSync } from "node:fs";

const id = process.argv[2];
const packs = existsSync("packs")
  ? readdirSync("packs", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
  : [];

if (id && !packs.includes(id)) {
  console.error(`conformance: no pack "${id}" in packs/ (found: ${packs.join(", ") || "none"})`);
  process.exit(1);
}

const targets = id ? [id] : packs;
console.log(`conformance: stub, nothing checked yet (pack-contract task 4). Packs: ${targets.join(", ") || "none"}`);
