import type { Kind } from "../../core/pack";

export const categories: Record<string, { label: string; kinds: Kind[] }> = {
  base: { label: "Base board", kinds: ["purchase", "recipe", "free"] },
  post: { label: "Post", kinds: ["purchase", "recipe", "free"] },
  pole: { label: "Pole", kinds: ["purchase", "recipe", "free"] },
  body: { label: "Body box", kinds: ["purchase", "recipe"] },
  roof: { label: "Roof", kinds: ["purchase", "recipe"] },
  perch: { label: "Perch", kinds: ["purchase", "recipe"] },
  hook: { label: "Hanging hook", kinds: ["purchase", "free"] },
};
