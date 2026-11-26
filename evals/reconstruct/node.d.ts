// The Node APIs this eval uses. The repo has no @types/node.
declare module "node:fs" {
  export function readdirSync(path: URL): string[];
  export function readFileSync(path: URL, encoding: "utf8"): string;
  export function writeFileSync(path: URL, data: string): void;
  export function mkdirSync(path: URL, options: { recursive: true }): void;
  export function copyFileSync(from: URL, to: URL): void;
  export function existsSync(path: URL): boolean;
  export function statSync(path: URL): { size: number };
  export function rmSync(path: URL | string, options: { recursive?: boolean; force: boolean }): void;
}

declare module "node:os" {
  export function tmpdir(): string;
}

declare module "node:child_process" {
  export function spawnSync(
    command: string,
    args: string[],
    options: { timeout: number },
  ): { status: number | null; stderr: { toString(): string } | null; error?: Error };
}

declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  exitCode: number | undefined;
};
