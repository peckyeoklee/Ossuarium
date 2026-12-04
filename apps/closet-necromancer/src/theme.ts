import { formatDollars } from "../../../core/index";
import pack, { type Tier } from "../../../packs/costume";

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function applyTheme(root: HTMLElement) {
  for (const [key, value] of Object.entries(pack.theme ?? {})) root.style.setProperty(`--${kebab(key)}`, value);
}

export const TIER_COLOR: Record<Tier, string> = {
  buy: "var(--tier-buy)",
  own: "var(--tier-own)",
  modify: "var(--tier-modify)",
  build: "var(--tier-build)",
};

export const TIER_LABEL: Record<Tier, string> = { buy: "Buy it", own: "Use yours", modify: "Change one", build: "Make it" };

export const money = formatDollars;
export const TITLE = "Closet Necromancer";
