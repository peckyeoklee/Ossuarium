import type { Price } from "../../../core/index";
import type { FindResult } from "../../../mcp/sourcing/find";

/** Countries offered for shop listings; shops must ship there. Asked, never assumed. */
export const COUNTRIES: Record<string, string> = { US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", IE: "Ireland", DE: "Germany", FR: "France", NZ: "New Zealand" };

/** Asks the dev server's find_listings for one part. Returns the cheapest live listing as an engine price, or null. */
export async function findLive(query: string, country: string): Promise<{ price: Price | null; result: FindResult }> {
  const res = await fetch("./api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, country }) });
  const data = (await res.json().catch(() => ({ error: `the finder answered ${res.status}` }))) as FindResult | { error: string };
  if (!res.ok || "error" in data) throw new Error("error" in data ? data.error : "the finder failed");
  // The plan is in USD: take the cheapest USD live listing, else the first live one (shown, not used).
  const lives = data.listings.filter((l) => l.kind === "live" && l.price);
  const live = lives.find((l) => l.price!.currency === "USD") ?? lives[0];
  const price: Price | null = live
    ? { cents: live.price!.cents, currency: live.price!.currency, source: live.source, url: live.url, capturedAt: live.capturedAt, kind: "live" }
    : null;
  return { price, result: data };
}
