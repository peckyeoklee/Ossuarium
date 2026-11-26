import pack, { type Tier, type Tool } from "../../../packs/papercraft";

export const { tokens, copy } = pack.theme;

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function applyTheme(root: HTMLElement) {
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty(`--${kebab(key)}`, value);
}

export const crayon = (tool: Tool) => tokens[`crayon${tool[0]!.toUpperCase()}${tool.slice(1)}`]!;

export const TIER_COLOR: Record<Tier, string> = {
  fold: "var(--pumpkin)",
  flat: "var(--crayon-leg)",
  skip: "var(--ink-muted)",
};
