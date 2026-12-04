import type { Kind } from "../../core/pack";
import { kinds, PART_TOOLS } from "./taxonomy";

/** One category per crayon. Every part can be made from card (recipe) or swapped for a craft supply (purchase). */
export const categories: Record<string, { label: string; kinds: Kind[] }> = Object.fromEntries(
  PART_TOOLS.map((tool) => [tool, { label: kinds[tool].label, kinds: ["recipe", "purchase"] as Kind[] }]),
);
