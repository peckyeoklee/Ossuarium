import { formatDollars, type Plan } from "../../core/types";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The one-line answer for a paper monster plan, with what still stands in the way. */
export function verdict(plan: Plan): string {
  if (plan.parts.length === 0) return "Nothing found: no monster parts in the drawing.";
  const chosen = plan.parts.flatMap((r) => (r.status === "chosen" ? [r] : []));
  const made = chosen.filter((r) => r.option.kind === "recipe").length;
  const bought = chosen.filter((r) => r.option.kind === "purchase").length;
  const held = plan.parts.filter((p) => p.status === "needsConfirm").length;
  const blocked = plan.parts.filter((p) => p.status === "blocked").length;
  const notFree = plan.parts.filter((p) => p.status === "notFree").length;
  const bits = [`Paper monster: ${formatDollars(plan.totalCents)}`];
  if (made) bits.push(`${n(made, "part")} to cut and fold`);
  if (bought) bits.push(`${n(bought, "craft supply", "craft supplies")} to glue on`);
  if (plan.unpriced) bits.push(`${plan.unpriced} unpriced (no price found)`);
  if (held) bits.push(`${n(held, "part")} waiting for you to confirm`);
  if (blocked) bits.push(`${n(blocked, "part")} above this age band`);
  if (notFree) bits.push(`${n(notFree, "part")} not free (budget is 0)`);
  if (plan.overage) bits.push(`${formatDollars(plan.overage)} over budget`);
  if (plan.sharedSavings > 0) bits.push(`shared card saves ${formatDollars(plan.sharedSavings)}`);
  return bits.join(", ");
}
