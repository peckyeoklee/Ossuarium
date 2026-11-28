import { catalogue, type CostumePlan, type Listing } from "../../../packs/costume";

export interface ShoppingLine {
  materialId: string;
  name: string;
  /** Units the plan uses, summed across parts. */
  qty: number;
  unit: string;
  /** Whole packs to buy, and what they cost in cents. */
  packs: number;
  packQty: number;
  cost: number;
  deliveryDays: number;
  listing: Listing;
  forParts: string[];
}

/** One line per material, with quantities summed across parts and rounded up to whole packs. */
export function shoppingList(plan: CostumePlan): ShoppingLine[] {
  const byId = new Map<string, ShoppingLine & { unitCost: number }>();
  for (const { part, option } of plan.chosen) {
    for (const m of option.payload.materials) {
      // A live listing is one item at its own price; catalogue materials come in packs.
      const entry = catalogue.get(m.materialId) ?? { packQty: 1, deliveryDays: option.payload.deliveryDays };
      const line = byId.get(m.materialId) ?? {
        materialId: m.materialId,
        name: m.name,
        qty: 0,
        unit: m.unit,
        packs: 0,
        packQty: entry.packQty,
        cost: 0,
        deliveryDays: entry.deliveryDays,
        listing: m.listing,
        forParts: [],
        unitCost: m.cost / Math.max(m.qty, 1),
      };
      line.qty += m.qty * part.place.copies.value.n;
      if (!line.forParts.includes(part.label)) line.forParts.push(part.label);
      byId.set(m.materialId, line);
    }
  }
  return [...byId.values()].map(({ unitCost, ...l }) => {
    const packs = Math.ceil(l.qty / l.packQty);
    return { ...l, packs, cost: packs * (catalogue.get(l.materialId)?.priceCents ?? unitCost) };
  });
}

export interface Evening {
  day: number;
  steps: { partId: string; text: string; minutes: number }[];
  minutes: number;
}

/**
 * Lays the plan's steps out over evenings of `hoursPerDay`, in the plan's order (parent before child).
 * Orders go first so deliveries have the most time. A step longer than an evening gets an evening of its own.
 */
export function schedule(plan: CostumePlan, hoursPerDay: number): Evening[] {
  const capacity = hoursPerDay * 60;
  const buys = new Set(plan.chosen.filter((c) => c.option.tier === "buy").map((c) => c.part.id));
  const steps = [...plan.steps].sort((a, b) => Number(buys.has(b.partId)) - Number(buys.has(a.partId)));
  const evenings: Evening[] = [];
  for (const s of steps) {
    let last = evenings[evenings.length - 1];
    if (!last || (last.minutes > 0 && last.minutes + s.minutes > capacity)) {
      last = { day: evenings.length + 1, steps: [], minutes: 0 };
      evenings.push(last);
    }
    last.steps.push({ partId: s.partId, text: s.text, minutes: s.minutes });
    last.minutes += s.minutes;
  }
  return evenings;
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days from `today` until `eventDate` (YYYY-MM-DD), never below 0. */
export function daysUntil(eventDate: string, today: Date): number {
  const [y, m, d] = eventDate.split("-").map(Number);
  const event = Date.UTC(y!, m! - 1, d!);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.max(0, Math.round((event - start) / DAY));
}

export function isoDatePlus(today: Date, days: number): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
