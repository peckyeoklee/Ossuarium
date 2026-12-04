// `npm run new-pack <id>`: copies packs/example to packs/<id> with the id and name replaced, then runs its conformance laws.
// Refuses a bad id and never overwrites an existing folder. Test files and the minimal.ts snippet are not copied.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import process from "node:process";

const root = resolve(import.meta.dirname, "..");
const SOURCE = join(root, "packs", "example");
const RESERVED = new Set(["example", "core", "ui", "node_modules", "test", "tests"]);

/** Why an id is not usable as a pack folder and id, or null when it is fine. */
export function idProblem(id) {
  if (typeof id !== "string" || id === "") return "give a pack id, for example: npm run new-pack lantern";
  if (!/^[a-z][a-z0-9-]*$/.test(id)) return `"${id}" must start with a letter and use only lowercase letters, digits and hyphens`;
  if (id.length < 2 || id.length > 40) return `"${id}" must be 2 to 40 characters`;
  if (id.endsWith("-") || id.includes("--")) return `"${id}" must not end with a hyphen or contain "--"`;
  if (RESERVED.has(id)) return `"${id}" is reserved`;
  return null;
}

const title = (id) => id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
const skip = (path) => /\.test\.tsx?$/.test(path) || path.endsWith("minimal.ts");

function main(args) {
  const id = args[0];
  const problem = idProblem(id);
  if (problem) {
    console.error(`new-pack: ${problem}`);
    return 1;
  }
  const target = join(root, "packs", id);
  if (existsSync(target)) {
    console.error(`new-pack: packs/${id} already exists; pick another id or delete the folder yourself`);
    return 1;
  }
  cpSync(SOURCE, target, { recursive: true, filter: (src) => !skip(src) });
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".ts")) files.push(path);
    }
  };
  walk(target);
  for (const path of files) {
    const before = readFileSync(path, "utf8");
    const after = before
      .replace(/id: "example"/g, `id: "${id}"`)
      .replace(/name: "Birdhouse \(example pack\)"/g, `name: "${title(id)}"`);
    if (after !== before) writeFileSync(path, after);
  }
  console.log(`new-pack: created packs/${id} from packs/example (${files.length} files):`);
  for (const path of files) console.log(`  ${relative(root, path)}`);
  console.log(`new-pack: running npm run conformance -- ${id}`);
  const run = spawnSync("npm", ["run", "conformance", "--", id], { cwd: root, stdio: "inherit" });
  if (run.status !== 0) {
    console.error(`new-pack: conformance failed for packs/${id}; the folder is left in place so you can fix it`);
    return run.status ?? 1;
  }
  console.log(`new-pack: packs/${id} passes conformance. Next: replace the birdhouse categories, shapes, options and samples.`);
  return 0;
}

if (resolve(process.argv[1] ?? "") === import.meta.filename) {
  process.exit(main(process.argv.slice(2)));
}
