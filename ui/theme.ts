// Typed handles on ui/tokens.css. The CSS custom properties are the source of truth; these are names, not values.

export const ACCENTS = ["bone", "candle", "pumpkin"] as const;
export type Accent = (typeof ACCENTS)[number];

/** Which surface each accent belongs to. */
export const ACCENT_SURFACE: Record<Accent, string> = {
  bone: "Skeleton Key library",
  candle: "Closet Necromancer",
  pumpkin: "Paper Haunt",
};

export const isAccent = (v: unknown): v is Accent => typeof v === "string" && (ACCENTS as readonly string[]).includes(v);

/** Sets the accent for everything inside `el` (usually document.documentElement). */
export function setAccent(el: HTMLElement, accent: Accent): void {
  el.dataset.accent = accent;
}

const v = (name: string) => `var(--sk-${name})`;

export const color = {
  bg: v("bg"),
  bgRaised: v("bg-raised"),
  surface: v("surface"),
  surface2: v("surface-2"),
  line: v("line"),
  lineSoft: v("line-soft"),
  bone: v("bone"),
  dust: v("dust"),
  faint: v("faint"),
  danger: v("danger"),
  ok: v("ok"),
  accent: v("accent"),
  accentStrong: v("accent-strong"),
  accentInk: v("accent-ink"),
  accentSoft: v("accent-soft"),
  accentOnPaper: v("accent-on-paper"),
  paper: v("paper"),
  paper2: v("paper-2"),
  ink: v("ink"),
  ink2: v("ink-2"),
  ink3: v("ink-3"),
  rule: v("rule"),
} as const;

export const font = { display: v("font-display"), body: v("font-body"), mono: v("font-mono") } as const;

export const TEXT_SIZES = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];
export const text = (size: TextSize) => v(`text-${size}`);

export const SPACES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type Space = (typeof SPACES)[number];
export const space = (n: Space) => v(`space-${n}`);

export const radius = { sm: v("radius-sm"), md: v("radius-md"), lg: v("radius-lg"), pill: v("radius-pill") } as const;

/** The Google Fonts stylesheet that tokens.css imports (Fraunces, Instrument Sans, JetBrains Mono). */
export const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Instrument+Sans:wght@400..700&family=JetBrains+Mono:wght@400;600&display=swap";
