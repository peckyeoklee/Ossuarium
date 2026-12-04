import { seededFor } from "./catalogue";
import { searchLinks } from "./searchLinks";
import { searchCatalog, type Fetch } from "./shopify";

/**
 * find_listings: priced listings first (cheapest first), then search links. Never an estimated price.
 * kind "live": fetched from the Shopify Global Catalog at `capturedAt` (cached at most 10 minutes).
 * kind "seeded": written by hand, `capturedAt` is the date it was written.
 * kind "search": a plain link to a store's search page, no price; `capturedAt` is when the link was made.
 */
export interface Listing {
  kind: "live" | "seeded" | "search";
  title: string;
  url: string;
  source: string;
  capturedAt: string;
  price?: { cents: number; currency: string };
  /** seeded only: how much one listing holds */
  pack?: { size: number; unit: string };
}

export interface FindQuery {
  query: string;
  unit: string;
  /** ISO 3166-1 alpha-2. Required: never assumed. */
  country: string;
  max?: number;
}

export interface FindResult {
  listings: Listing[];
  /** why a source gave nothing, such as "live source failed: ..." */
  notes: string[];
}

export interface Deps {
  /** absent = no live source (seeded and search links only) */
  fetch?: Fetch;
  now?: () => Date;
  profile?: string;
}

export const LIVE_TTL_MS = 10 * 60 * 1000;
const liveCache = new Map<string, { at: number; listings: Listing[] }>();
export const clearCache = () => liveCache.clear();

async function live(q: FindQuery, deps: Deps, now: Date): Promise<Listing[]> {
  const key = `${q.country}|${q.query.toLowerCase()}`;
  const hit = liveCache.get(key);
  if (hit && now.getTime() - hit.at < LIVE_TTL_MS) return hit.listings;
  const candidates = await searchCatalog({ query: q.query, country: q.country, limit: 8 }, deps.fetch!, deps.profile);
  const capturedAt = now.toISOString();
  const listings = candidates.map((c): Listing => ({ kind: "live", title: c.title, url: c.url, source: c.store, capturedAt, price: { cents: c.amount, currency: c.currency } }));
  liveCache.set(key, { at: now.getTime(), listings });
  return listings;
}

export async function findListings(q: FindQuery, deps: Deps = {}): Promise<FindResult> {
  if (typeof q.query !== "string" || q.query.trim() === "") throw new Error("query is required");
  if (!/^[A-Z]{2}$/.test(q.country ?? "")) throw new Error(`a two-letter country code is required, got "${q.country}"`);
  const now = (deps.now ?? (() => new Date()))();
  const max = Math.max(1, Math.min(20, q.max ?? 5));
  const notes: string[] = [];

  let liveListings: Listing[] = [];
  if (deps.fetch) {
    try {
      liveListings = await live(q, deps, now);
      if (liveListings.length === 0) notes.push("live source: no product found");
    } catch (e) {
      notes.push(`live source failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  } else notes.push("live source off");

  const seeded = seededFor(q.query).map((s): Listing => ({
    kind: "seeded",
    title: s.title,
    url: s.url,
    source: s.source,
    capturedAt: s.capturedAt,
    price: { cents: s.cents, currency: s.currency },
    pack: { size: s.packSize, unit: s.unit },
  }));

  const priced = [...liveListings, ...seeded]
    .filter((l) => !isDevStore(l.url))
    .sort((a, b) => a.price!.cents - b.price!.cents)
    .slice(0, max);
  const links = searchLinks(q.query, q.country).map((s): Listing => ({ kind: "search", title: `search on ${s.store}`, url: s.url, source: s.store, capturedAt: now.toISOString() }));
  return { listings: [...priced, ...links], notes };
}

function isDevStore(url: string): boolean {
  try {
    return new URL(url).host.endsWith(".myshopify.com");
  } catch {
    return true;
  }
}
