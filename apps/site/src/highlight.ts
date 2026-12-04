// A tiny TypeScript highlighter for the code samples: comments, strings, keywords, numbers, types. No dependency.
// No alias imports here: site.test.ts loads this file under vitest.

export type TokenKind = "comment" | "string" | "keyword" | "number" | "type" | "fn" | "plain";
export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set(
  "as async await break case catch const continue default else export extends false for from function if import in interface let new null of return switch throw true try type typeof undefined void while".split(" "),
);

const RULES: [TokenKind | "word", RegExp][] = [
  ["comment", /\/\/[^\n]*|\/\*[\s\S]*?\*\//y],
  ["string", /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/y],
  ["number", /\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b/y],
  ["word", /[A-Za-z_$][\w$]*/y],
  ["plain", /\s+|[^\sA-Za-z_$"'`\d/]+|\//y],
];

/** Splits source into tokens; joining every token's text gives the source back unchanged. */
export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  const push = (kind: TokenKind, text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind && kind === "plain") last.text += text;
    else out.push({ kind, text });
  };
  while (at < src.length) {
    let matched = false;
    for (const [kind, re] of RULES) {
      re.lastIndex = at;
      const m = re.exec(src);
      if (!m || m[0].length === 0) continue;
      const text = m[0];
      if (kind === "word") {
        const next = src.slice(at + text.length).match(/^\s*(\S)/)?.[1];
        push(KEYWORDS.has(text) ? "keyword" : /^[A-Z]/.test(text) ? "type" : next === "(" ? "fn" : "plain", text);
      } else push(kind, text);
      at += text.length;
      matched = true;
      break;
    }
    if (!matched) push("plain", src[at++]!);
  }
  return out;
}

/** Lines in a source file as an editor counts them (a final newline does not start a new line). */
export const lineCount = (src: string): number => src.replace(/\n$/, "").split("\n").length;
