import type { Plan } from "../../core/types";

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The one-line answer for a paper decoration: what to cut and fold, what to glue on, and what still stands in the way. */
export function verdict(plan: Plan): string {
  if (plan.parts.length === 0) return "Nothing found: no parts in the drawing.";
  const chosen = plan.parts.flatMap((r) => (r.status === "chosen" ? [r] : []));
  const made = chosen.filter((r) => r.option.kind === "recipe").length;
  const bought = chosen.filter((r) => r.option.kind === "purchase").length;
  const held = plan.parts.filter((p) => p.status === "needsConfirm").length;
  const blocked = plan.parts.filter((p) => p.status === "blocked").length;
  const notFree = plan.parts.filter((p) => p.status === "notFree").length;
  const bits: string[] = [];
  if (made) bits.push(`${n(made, "part")} to cut and fold`);
  if (bought) bits.push(`${n(bought, "craft supply", "craft supplies")} to glue on`);
  if (plan.unpriced) bits.push(`${plan.unpriced} with no price found`);
  if (held) bits.push(`${n(held, "part")} to check first`);
  if (blocked) bits.push(`${n(blocked, "part")} for an older age band`);
  if (notFree) bits.push(`${n(notFree, "part")} not free`);
  if (bits.length === 0) return "Nothing to build yet.";
  const [first, ...rest] = bits;
  return [first!.charAt(0).toUpperCase() + first!.slice(1), ...rest].join(", ") + ".";
}
