import { formatDollars, type Plan } from "../../core/types";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The one-line answer: what the costume costs, how it splits, and what still holds it back. */
export function verdict(plan: Plan): string {
  if (plan.parts.length === 0) return "Nothing found: no costume parts in the picture.";
  // a part that comes with another's purchase (a hat's brim) is not a separate buy
  const chosen = plan.parts.flatMap((r) => (r.status === "chosen" && !r.coveredBy ? [r.option] : []));
  const count = (tier: string) => chosen.filter((o) => o.tier === tier).length;
  const mix = [
    count("buy") && `buy ${count("buy")}`,
    count("modify") && `change ${count("modify")}`,
    count("build") && `make ${count("build")}`,
    count("own") && `use ${count("own")} of yours`,
  ].filter(Boolean);
  const bits = [`Costume for ${formatDollars(plan.totalCents)}${plan.unpriced ? ` + ${plan.unpriced} unpriced (no price found)` : ""}`];
  if (mix.length) bits.push(mix.join(", "));
  const held = plan.parts.filter((p) => p.status === "needsConfirm").length;
  const blocked = plan.parts.filter((p) => p.status === "blocked").length;
  if (held) bits.push(`${n(held, "part")} waiting for you to confirm`);
  if (blocked) bits.push(`${n(blocked, "part")} above your skill`);
  if (plan.overage) bits.push(`${formatDollars(plan.overage)} over your budget`);
  if (plan.gap) bits.push(`free-only: ${formatDollars(plan.gap)} more would buy the rest`);
  if (plan.sharedSavings > 0) bits.push(`shared materials save ${formatDollars(plan.sharedSavings)}`);
  return bits.join("; ");
}
