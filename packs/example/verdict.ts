import { formatDollars, type Plan } from "../../core/types";

export function verdict(plan: Plan): string {
  if (plan.parts.length === 0) return "Nothing found: no birdhouse parts in the picture.";
  const held = plan.parts.filter((p) => p.status === "needsConfirm").length;
  const blocked = plan.parts.filter((p) => p.status === "blocked").length;
  const bits = [`Birdhouse: ${formatDollars(plan.totalCents)}`];
  if (plan.unpriced) bits.push(`+ ${plan.unpriced} unpriced (no price found)`);
  if (held) bits.push(`${held} part${held === 1 ? "" : "s"} waiting for you to confirm`);
  if (blocked) bits.push(`${blocked} part${blocked === 1 ? "" : "s"} above your skill`);
  if (plan.sharedSavings > 0) bits.push(`shared materials save ${formatDollars(plan.sharedSavings)}`);
  return bits.join(", ");
}
