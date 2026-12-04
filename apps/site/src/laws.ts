// The conformance law ids, read from the source of core/conformance/laws.ts at build time so the list cannot drift.
// No alias imports here: site.test.ts loads this file under vitest, which has no "skeleton-key" alias.
import source from "../../../core/conformance/laws.ts?raw";

export interface LawGroup {
  key: "laws" | "shapeLaws" | "manualLaws";
  title: string;
  ids: string[];
}

const TITLES: Record<LawGroup["key"], string> = {
  laws: "Decisions, money and the model",
  shapeLaws: "Shapes",
  manualLaws: "The manual",
};

/** Splits laws.ts into its three `const name: Law[] = [` arrays and collects each law's `id: "..."`. */
export function parseLaws(src: string): LawGroup[] {
  const starts = [...src.matchAll(/const (laws|shapeLaws|manualLaws): Law\[\] = \[/g)].map((m) => ({ key: m[1] as LawGroup["key"], at: m.index }));
  const order = /export const allLaws = \[([^\]]+)\]/.exec(src)?.[1]?.split(",").map((s) => s.trim().replace(/^\.\.\./, "")) ?? [];
  const groups = starts.map((s, i) => {
    const body = src.slice(s.at, starts[i + 1]?.at ?? src.length);
    return { key: s.key, title: TITLES[s.key], ids: [...body.matchAll(/\n\s{4}id: "([^"]+)"/g)].map((m) => m[1]!) };
  });
  return order.map((k) => groups.find((g) => g.key === k)).filter((g): g is LawGroup => g !== undefined);
}

export const LAW_GROUPS: LawGroup[] = parseLaws(source);
export const LAW_IDS: string[] = LAW_GROUPS.flatMap((g) => g.ids);

/** One line per law, in plain words. site.test.ts fails if a law is added or renamed without a line here. */
export const LAW_TEXT: Record<string, string> = {
  "rule-a-needs-confirm-below-0.6": "A part below 0.6 confidence waits for the user; exactly 0.6 passes.",
  "rule-b-empty-plan": "An empty picture gives a $0 plan and a verdict that says nothing was found.",
  "rule-c-cheapest-then-skill-then-id": "Each part gets its cheapest option, ties broken by lower skill, then by option id.",
  "rule-d-and-e-skill": "Nothing above the user's skill is chosen, and every exclusion says which skill it needs.",
  "rule-f-own-only-when-declared": "A part counts as owned only when the user says so, and then it costs 0.",
  "rule-g-null-cost-unpriced": "An option with no price is never chosen and is counted as unpriced.",
  "rule-h-price-has-evidence": "Every price carries its source, URL and capture date.",
  "rule-i-shared-material-counted-once": "A material shared by several parts is bought once, and the saving is reported.",
  "rule-j-zero-budget-free-only": "A budget of 0 chooses only free options and lists the gap.",
  "rule-k-overage-and-ranking": "Over budget, the plan reports the overage and ranks what to cut.",
  "rule-maxmakes-limits-recipes": "maxMakes caps how many parts the user has to make.",
  "money-is-integer-cents": "Every amount is a whole number of cents.",
  "options-at-least-one-per-part": "The pack offers at least one way to get every part.",
  "law-touches-parent-no-centre-inside": "Every solid touches its parent, and no centre sits inside another solid.",
  "law-height-and-mirror": "The model is the requested height, stands on the ground, and copies are symmetric.",
  "law-translation-scale-invariance": "Scaling every shape prior by the same factor gives the same model.",
  "law-primitive-fits-its-box": "Every cylinder, cone, sphere or cutout stays inside its bounding box.",
  "law-measure-within-box": "Measured area and volume are positive and never exceed the box's own.",
  "law-mirror-copies-symmetric": "Mirrored copies, such as 2 wings, are mirror images about their parent.",
  "law-side-anchor-touches-face": "A part anchored to a side sits flush on that face of its parent.",
  "manual-every-part-once": "Every included part appears in exactly one step, numbered from 1.",
  "manual-parent-before-child": "A parent's step comes before its children's steps.",
  "manual-root-first": "Step 1 is the root part.",
  "manual-held-back-left-out": "Parts waiting for confirmation are in neither the steps nor the box.",
  "manual-deterministic": "The same input always gives the same manual.",
  "manual-in-the-box-one-line-per-part": "In the box has 1 line per included part, in step order.",
  "manual-instruct-hook-has-text": "A pack's instruct hook always returns step text.",
};
