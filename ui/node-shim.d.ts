// Minimal types for the node API ui/tokens.test.ts uses to read the real stylesheets (vitest hands CSS imported with
// ?raw back as an empty string), so the repo still needs no @types/node. Merges with apps/site/src/node-shim.d.ts.
declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function readdirSync(path: string, options: { recursive: true }): string[];
}
