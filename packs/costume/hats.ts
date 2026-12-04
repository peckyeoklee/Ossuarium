import type { Part, Solid } from "../../core/types";

/**
 * A hat in a picture is one part, but a hat is built from two: the brim and the crown. The pack puts a brim under
 * every brimmed hat: the brim takes the hat's place in the tree and the hat (now the crown) sits on the brim. So the
 * diagram reads as a cone on a disc, and the manual can show the crown being glued to the brim. The brim is not read:
 * it takes the hat's confidence, so an unsure hat brings an unsure brim.
 */

export type HatStyle = "pointed" | "top" | "wide";

const has = (label: string, ...words: string[]) => words.some((w) => label.includes(w));

/** The crown style a hat label points to, or null for headwear without a brim (hoods, horns, crowns, bandanas). */
export function hatStyle(label: string): HatStyle | null {
  const l = label.toLowerCase();
  if (!has(l, "hat") || has(l, "hood", "horn", "beanie", "cap ")) return null;
  if (has(l, "top hat", "stovepipe")) return "top";
  if (has(l, "witch", "pointed", "wizard", "cone")) return "pointed";
  return "wide";
}

export const brimId = (hatId: string) => `${hatId}-brim`;

/** Puts a brim under every brimmed hat that has none yet. Pure; the input is not changed. */
export function withBrims(parts: readonly Part[]): Part[] {
  const ids = new Set(parts.map((p) => p.id));
  const out: Part[] = [];
  for (const p of parts) {
    const style = p.category === "headwear" ? hatStyle(p.label) : null;
    const onBrim = parts.some((b) => b.id === p.parent && b.category === "brim");
    if (!style || onBrim || ids.has(brimId(p.id))) {
      out.push({ ...p });
      continue;
    }
    out.push({ id: brimId(p.id), category: "brim", label: "Hat brim", confidence: p.confidence, parent: p.parent, copies: 1, needsConfirm: p.needsConfirm });
    out.push({ ...p, parent: brimId(p.id) });
  }
  return out;
}

/**
 * The pack's `realise`: a top hat or a wide-brimmed hat gets a narrower cylinder crown instead of the pointed cone,
 * so its brim shows round it. Only the crown's width changes, about its placed centre, never a height or a vertical
 * position, so its contact with the brim and the model's height hold. (Widening the brim instead would move the
 * faces its side children attach to.)
 */
export function realise(part: Part, solid: Solid): Solid {
  // a part with its own shape (set by a reader or a test) is drawn as given
  if (part.shape !== undefined) return solid;
  const wider = (k: number): Solid => ({ ...solid, size: [solid.size[0] * k, solid.size[1], solid.size[2] * k] });
  if (part.category !== "headwear") return solid;
  const style = hatStyle(part.label);
  return style === "top" || style === "wide" ? { ...wider(style === "top" ? 0.8 : 0.72), kind: "cylinder" } : solid;
}
