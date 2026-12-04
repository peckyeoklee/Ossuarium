// The Riso design rules (spec .kiro/specs/ui-design, D1 to D4), checked on the real stylesheets and sources.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Stylesheets are read from disk: vitest hands CSS imported with ?raw back as an empty string.
const read = (f: string) => readFileSync(f, "utf8");
const tokens = read("ui/tokens.css");
const cssUnder = (dir: string) =>
  readdirSync(dir, { recursive: true })
    .map((f) => `${dir}/${f.replace(/\\/g, "/")}`)
    .filter((f) => f.endsWith(".css") && !f.includes("/dist/") && !f.includes("/node_modules/"));
const sheets: Record<string, string> = Object.fromEntries(
  [...cssUnder("ui").filter((f) => f !== "ui/tokens.css"), ...cssUnder("apps/closet-necromancer/src"), ...cssUnder("apps/paper-haunt/src"), ...cssUnder("apps/site/src")].map((f) => [f, read(f)]),
);
const sources = import.meta.glob(["./*.tsx", "../apps/*/src/**/*.tsx", "!./**/*.test.tsx", "!../apps/*/src/**/*.test.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const noComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const token = (name: string): string => {
  const m = new RegExp(`--${name}:\\s*([^;]+);`).exec(tokens);
  if (!m) throw new Error(`token --${name} missing`);
  return m[1]!.trim().toLowerCase();
};
/** WCAG 2 relative luminance and contrast ratio. */
const luminance = (hex: string) => {
  const v = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
/** every rule block, as [selector, body] */
const rules = (css: string): [string, string][] => [...noComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]!.trim(), m[2]!]);

describe("Riso tokens", () => {
  it("riso-tokens-exact", () => {
    const want: Record<string, string> = {
      bg: "#f4f1ea", card: "#fffdf8", ink: "#1e2a78", muted: "#4a5390", face: "#fffdf8", shade: "#d9ddf2",
      accent: "#ff5a5f", sel: "#ff5a5f", "sel-fg": "#111111", num: "#1e2a78", "num-fg": "#fffdf8", line: "2px",
    };
    for (const [k, v] of Object.entries(want)) expect(token(k), k).toBe(v);
  });
  it("legacy-aliases-point-at-riso", () => {
    expect(token("sk-bg")).toBe("var(--bg)");
    expect(token("sk-bone")).toBe("var(--ink)");
    expect(token("sk-dust")).toBe("var(--muted)");
    expect(token("sk-paper")).toBe("var(--card)");
    // the old per-surface accent is ink: coral is kept for selection only
    expect(token("sk-accent")).toBe("var(--ink)");
    expect(tokens).not.toMatch(/\[data-accent=/);
    for (const r of ["sm", "md", "lg", "pill"]) expect(token(`sk-radius-${r}`)).toBe("0");
  });
  it("contrast-at-least-4.5", () => {
    const pairs: [string, string][] = [["ink", "bg"], ["ink", "card"], ["muted", "bg"], ["muted", "card"], ["sel-fg", "sel"], ["num-fg", "num"]];
    for (const [fg, bg] of pairs) expect(contrast(token(fg), token(bg)), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
  });
});

describe("Riso rules on every stylesheet", () => {
  it("no-hex-outside-tokens", () => {
    expect(Object.keys(sheets).length).toBeGreaterThan(3);
    for (const [f, css] of Object.entries(sheets)) expect(css.length, f).toBeGreaterThan(100); // really read, not empty
    const bad = Object.entries(sheets).flatMap(([f, css]) => [...noComments(css).matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g)].map((m) => `${f}: ${m[0]}`));
    expect(bad).toEqual([]);
  });
  it("no-forbidden-styling: no gradient, blur, glow or soft shadow; the one hard shadow is the upload card's", () => {
    const bad: string[] = [];
    for (const [f, css] of Object.entries(sheets)) {
      for (const [sel, body] of rules(css)) {
        if (/gradient\(|backdrop-filter|filter:\s*blur|text-shadow/.test(body)) bad.push(`${f} ${sel}`);
        for (const m of body.matchAll(/box-shadow:\s*([^;]+)/g)) {
          const v = m[1]!.trim();
          const ok = v === "none" || /^(inset\s+)?0 0 0 (var\(--line\)|2px|1px) var\(--ink\)( inset)?$/.test(v) || (v === "6px 6px 0 var(--ink)" && /upload/.test(sel));
          if (!ok) bad.push(`${f} ${sel}: box-shadow ${v}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it("accent-only-on-selected-and-model: --sel and --accent sit only in selected, primary or model-face rules", () => {
    const allowed = /aria-pressed="true"|aria-checked="true"|aria-selected="true"|aria-current|:checked|\.is-on|\.is-selected|--primary|:focus-visible|:focus|::selection|accent-face|__face|sk-iso|mesh|\.ph-skip|outline/;
    const bad: string[] = [];
    for (const [f, css] of Object.entries(sheets)) {
      for (const [sel, body] of rules(css)) {
        if (!/var\(--(sel|accent)\)/.test(body)) continue;
        // a focus ring is allowed to be coral (D2.4)
        const onlyOutline = body.split(";").filter((d) => /var\(--(sel|accent)\)/.test(d)).every((d) => /outline/.test(d));
        if (!onlyOutline && !allowed.test(sel)) bad.push(`${f}: ${sel}`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("selected-is-bold: every coral background also sets weight 800", () => {
    const bad: string[] = [];
    for (const [f, css] of Object.entries({ ...sheets, tokens })) {
      for (const [sel, body] of rules(css)) if (/background:\s*var\(--sel\)/.test(body) && !/font-weight:\s*800/.test(body)) bad.push(`${f}: ${sel}`);
    }
    expect(bad).toEqual([]);
  });
  it("no-rounded-corners: radius 0 everywhere except circles", () => {
    const bad = Object.entries(sheets).flatMap(([f, css]) =>
      [...noComments(css).matchAll(/border-radius:\s*([^;]+);/g)].map((m) => m[1]!.trim()).filter((v) => !/^(0|50%|999px|inherit|var\(--sk-radius-[a-z]+\))$/.test(v)).map((v) => `${f}: ${v}`),
    );
    expect(bad).toEqual([]);
  });
  it("focus-ring-rule", () => {
    expect(noComments(tokens)).toMatch(/:focus-visible\s*\{[^}]*outline:\s*3px solid var\(--sel\);[^}]*outline-offset:\s*2px;/);
  });
  it("one-type-family: Inter Tight; mono only through the code token", () => {
    expect(token("font")).toBe(`"inter tight", sans-serif`);
    const bad = Object.entries(sheets).flatMap(([f, css]) => [...noComments(css).matchAll(/font-family:\s*([^;]+)/g)].map((m) => m[1]!.trim()).filter((v) => !/^var\(--(font|font-code|sk-font-body|sk-font-display|sk-font-mono)\)$|^inherit$/.test(v)).map((v) => `${f}: ${v}`));
    expect(bad).toEqual([]);
  });
});

describe("Riso copy rules", () => {
  it("no-placeholder-copy: sample prices are seeded with a source and date, never called placeholders", () => {
    const bad = Object.entries(sources).filter(([, s]) => /placeholder price|prices are placeholders/i.test(s)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
  it("no retired brand names in the UI", () => {
    const bad = Object.entries(sources).filter(([, s]) => /Skeleton Key|IKEA/.test(s)).map(([f]) => f);
    expect(bad).toEqual([]);
  });
});
