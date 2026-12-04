import type { GetHow } from "../core/types";
import { HOW_LABEL } from "./price";

const GLYPH: Record<GetHow, string> = { own: "✓", buy: "$", make: "✂", missing: "!" };

export interface HowBadgeProps {
  how: GetHow;
  className?: string;
}

/** "You own it", "Buy", "Make" or "Missing", with a glyph so the four read apart in black-and-white print too. */
export function HowBadge({ how, className }: HowBadgeProps) {
  return (
    <span className={["sk-how", `sk-how--${how}`, className].filter(Boolean).join(" ")}>
      <span className="sk-how__glyph" aria-hidden="true">{GLYPH[how]}</span>
      {HOW_LABEL[how]}
    </span>
  );
}
