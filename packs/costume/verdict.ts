import type { Verdict } from "../../core/types";
import { objective } from "./judge";
import type { CostumePlan, CostumeSettings } from "./types";

export const NOT_READY = "Not ready in time";

const evenings = (n: number) => `${n} ${n === 1 ? "evening" : "evenings"}`;

/** Hands-on evenings needed at the wearer's hours per day. */
export const eveningsNeeded = (minutes: number, hoursPerDay: number) => Math.max(1, Math.ceil(minutes / (hoursPerDay * 60)));

export function verdict(plan: CostumePlan, settings: CostumeSettings): Verdict {
  const need = eveningsNeeded(plan.totals.minutes, settings.hoursPerDay);
  const late = plan.chosen.filter((c) => c.option.payload.deliveryDays > settings.daysLeft).map((c) => `${c.part.label}: ${c.option.label} arrives after the event`);
  const reasons = [...late, ...(need > settings.daysLeft ? [`needs ${evenings(need)}, but the event is in ${settings.daysLeft} days`] : [])];
  if (reasons.length > 0) return { ok: false, headline: NOT_READY, reasons };
  const placeholder = plan.chosen.some((c) => c.option.payload.materials.some((m) => m.listing.placeholder));
  return {
    ok: true,
    headline: `Ready in ${evenings(need)} for ${objective.format(plan.totals.cost)}${placeholder ? " (placeholder prices)" : ""}`,
    reasons: [],
  };
}
