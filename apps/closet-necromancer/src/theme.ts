import pack, { type Tier } from "../../../packs/costume";

export const { tokens, copy } = pack.theme;

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function applyTheme(root: HTMLElement) {
  for (const [key, value] of Object.entries(tokens)) root.style.setProperty(`--${kebab(key)}`, value);
}

export const TIER_COLOR: Record<Tier, string> = {
  buy: "var(--tier-buy)",
  own: "var(--tier-own)",
  modify: "var(--tier-modify)",
  build: "var(--tier-build)",
};

export const TIER_LABEL: Record<Tier, string> = Object.fromEntries(
  Object.entries(pack.tiers).map(([k, v]) => [k, v.label]),
) as Record<Tier, string>;

export const money = (cents: number) => pack.objective.format(cents);
