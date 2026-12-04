// Minimal types for the 2 node APIs site.test.ts uses, so the repo needs no @types/node (same approach as server/node-shim.d.ts).
declare module "node:child_process" {
  export function spawnSync(
    command: string,
    args: readonly string[],
    options: { encoding: "utf8"; cwd?: string },
  ): { status: number | null; stdout: string; stderr: string };
}
declare module "node:fs" {
  export function existsSync(path: string): boolean;
}
