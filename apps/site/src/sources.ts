// Every code sample on the page is imported as raw text from the real file, so the page cannot drift from the code.
// No alias imports here: site.test.ts loads this file under vitest.
import minimal from "../../../packs/example/minimal.ts?raw";
import index from "../../../packs/example/index.ts?raw";
import categories from "../../../packs/example/categories.ts?raw";
import shapes from "../../../packs/example/shapes.ts?raw";
import skill from "../../../packs/example/skill.ts?raw";
import options from "../../../packs/example/options.ts?raw";
import instruct from "../../../packs/example/instruct.ts?raw";
import verdict from "../../../packs/example/verdict.ts?raw";
import samples from "../../../packs/example/samples/index.ts?raw";
import redGreen from "../../../docs/proof/papercraft-red-green.txt?raw";
import quickstart from "./snippets/quickstart.ts?raw";
import { lineCount } from "./highlight";

export interface SourceFile {
  tab: string;
  path: string;
  source: string;
  lines: number;
}

const file = (tab: string, path: string, source: string): SourceFile => ({ tab, path, source, lines: lineCount(source) });

export const MINIMAL = file("minimal.ts", "packs/example/minimal.ts", minimal);

/** The minimal pack first, then the full example pack (the birdhouse the demo runs). */
export const PACK_FILES: SourceFile[] = [
  MINIMAL,
  file("index.ts", "packs/example/index.ts", index),
  file("categories.ts", "packs/example/categories.ts", categories),
  file("shapes.ts", "packs/example/shapes.ts", shapes),
  file("skill.ts", "packs/example/skill.ts", skill),
  file("options.ts", "packs/example/options.ts", options),
  file("instruct.ts", "packs/example/instruct.ts", instruct),
  file("verdict.ts", "packs/example/verdict.ts", verdict),
  file("samples/index.ts", "packs/example/samples/index.ts", samples),
];

export const QUICKSTART = file("quickstart.ts", "apps/site/src/snippets/quickstart.ts", quickstart);

/** docs/proof/papercraft-red-green.txt split into its header, the red run and the green run. */
export function splitProof(text: string): { header: string; red: string; green: string } {
  const red = text.indexOf("## RED");
  const green = text.indexOf("## GREEN");
  if (red < 0 || green < 0) return { header: "", red: text, green: "" };
  return { header: text.slice(0, red).trim(), red: text.slice(red, green).trim(), green: text.slice(green).trim() };
}
export const PROOF = { path: "docs/proof/papercraft-red-green.txt", ...splitProof(redGreen) };
