// Plain-word helpers for prices and how a part is got. Pure: no DOM, no React.
import { formatDollars } from "../core/types";
import type { GetHow, Price, ShoppingLine } from "../core/types";

export const NO_PRICE = "no price found";

/** Integer cents as dollars; null is never estimated. */
export const money = (cents: number | null): string => (cents === null ? NO_PRICE : formatDollars(cents));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" or an ISO timestamp → "1 Dec 2026". Anything else is shown as given. */
export function formatDay(captured: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(captured.trim());
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
  if (!m || !month) return captured;
  return `${Number(m[3])} ${month} ${m[1]}`;
}

/** "2026-12-04T14:02:00Z" → "14:02 UTC"; null when the capture has no time. */
export function formatTime(captured: string): string | null {
  const m = /T(\d{2}):(\d{2})/.exec(captured);
  if (!m) return null;
  return `${m[1]}:${m[2]}${/Z$|[+-]00:?00$/.test(captured.trim()) ? " UTC" : ""}`;
}

/** How the price was captured, in plain words (no engine terms). */
export function priceWords(p: Price): { headline: string; detail: string } {
  const day = formatDay(p.capturedAt);
  switch (p.kind) {
    case "live": {
      const time = formatTime(p.capturedAt);
      return { headline: "Checked just now", detail: `Captured ${day}${time ? `, ${time}` : ""}` };
    }
    case "seeded":
      return { headline: `Example price, dated ${day}`, detail: "Not checked against a shop today. Check before you buy." };
    case "replayed":
      return { headline: "Recorded reading", detail: `Recorded on ${day}` };
  }
}

export const HOW_LABEL: Record<GetHow, string> = { own: "You own it", buy: "Buy", make: "Make", missing: "Missing" };

/** Shopping lines that cover a part, matched by ShoppingLine.partIds. */
export const linesFor = (partId: string, lines: readonly ShoppingLine[]): ShoppingLine[] => lines.filter((l) => l.partIds.includes(partId));
