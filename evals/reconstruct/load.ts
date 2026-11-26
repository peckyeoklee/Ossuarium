import { readdirSync, readFileSync } from "node:fs";
import type { Case, CaseFacts } from "./types";

export const CASES = new URL("./cases/", import.meta.url);
export const OUT = new URL("./out/", import.meta.url);
export const BASELINE = new URL("./baseline/", import.meta.url);

/** Every `cases/*.ts` file, in file-name order; each default-exports one Case whose id is its file name. */
export async function loadCases(): Promise<Case[]> {
  const files = readdirSync(CASES).filter((f) => f.endsWith(".ts")).sort();
  return Promise.all(
    files.map(async (file) => {
      const c = ((await import(new URL(file, CASES).href)) as { default?: Case }).default;
      if (!c?.drawing?.strokes || !c.expect) throw new Error(`cases/${file}: default export is not a Case`);
      if (!file.endsWith(`${c.id}.ts`)) throw new Error(`cases/${file}: id "${c.id}" does not match the file name`);
      return c;
    }),
  );
}

export const readFacts = (id: string): CaseFacts => JSON.parse(readFileSync(new URL(`${id}.json`, OUT), "utf8")) as CaseFacts;
