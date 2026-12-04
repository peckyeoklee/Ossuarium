import { theme, type Tool } from "../../../packs/papercraft";

export const { tokens, copy } = theme;

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function applyTheme(root: HTMLElement) {
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty(`--${kebab(key)}`, value);
}

export const crayon = (tool: Tool) => tokens[`crayon${tool[0]!.toUpperCase()}${tool.slice(1)}`]!;

/** Colours for how the engine settled a part. */
export const STATUS_COLOR = {
  make: "var(--pumpkin)",
  buy: "var(--crayon-eye)",
  stuck: "var(--ink-muted)",
} as const;
