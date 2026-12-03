const IMPORT =
  /(?:import|export)\s[^'"`;]*?\bfrom\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["']/g;
const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/;
const CORE_ALLOWED = new Set(["core/types", "core/pack", "core/vision"]);

export function specifiers(source: string): string[] {
  return [...source.matchAll(IMPORT)].map((m) => m[1] ?? m[2] ?? m[3]!);
}

function resolve(file: string, spec: string): string {
  const out: string[] = [];
  for (const seg of [...file.split("/").slice(0, -1), ...spec.split("/")]) {
    if (seg === ".." && out.length > 0 && out.at(-1) !== "..") out.pop();
    else if (seg !== "." && seg !== "") out.push(seg);
  }
  return out.join("/");
}

export function importViolations(file: string, source: string): string[] {
  const own = file.split("/")[1];
  return specifiers(source).flatMap((spec) => {
    if (!spec.startsWith(".")) return [];
    const target = resolve(file, spec).replace(SOURCE, "").replace(/\/index$/, "");
    const [root, pack] = target.split("/");
    if (root === "packs" && pack !== own) return [`${file}: imports another pack (${spec})`];
    if (root === "core" && !CORE_ALLOWED.has(target)) {
      return [`${file}: imports ${target}; packs may use only core/types, core/pack and core/vision`];
    }
    return [];
  });
}
