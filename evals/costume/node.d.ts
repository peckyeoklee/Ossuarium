// Node APIs this eval uses beyond evals/reconstruct/node.d.ts. The repo has no @types/node.
declare module "node:fs" {
  interface Bytes extends Uint8Array {
    toString(encoding?: "base64"): string;
  }
  export function readFileSync(path: URL): Bytes;
  export function appendFileSync(path: URL, data: string): void;
  export function writeFileSync(path: URL, data: string): void;
}

declare module "node:crypto" {
  export function createHash(algorithm: "sha256"): {
    update(data: string): { digest(encoding: "hex"): string };
  };
}
