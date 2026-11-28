/**
 * Shopify Global Catalog: live product search across Shopify merchants, by text, by image, or both.
 * No key is needed. Each request names an agent profile (a public JSON file declaring the catalog capabilities).
 * See https://shopify.dev/docs/agents/catalog/global-catalog.
 */

export const CATALOG_ENDPOINT = "https://catalog.shopify.com/api/ucp/mcp";
/** Shopify's published example profile. A deployed app should host its own and set UCP_AGENT_PROFILE. */
export const EXAMPLE_PROFILE = "https://shopify.dev/ucp/agent-profiles/examples/2026-08-25/valid-with-capabilities.json";

export interface Candidate {
  id: string;
  title: string;
  store: string;
  /** The product page, with Shopify's attribution parameters kept as returned. */
  url: string;
  imageUrl: string | null;
  amount: number;
  currency: string;
  condition: string[];
}

export interface CatalogQuery {
  query?: string;
  image?: { contentType: string; base64: string };
  /** ISO 3166-1 alpha-2. Required: we never assume a country. */
  country: string;
  limit?: number;
}

export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export function catalogRequest(q: CatalogQuery, profile: string) {
  if (!/^[A-Z]{2}$/.test(q.country)) throw new Error(`a two-letter country code is required, got "${q.country}"`);
  if (!q.query && !q.image) throw new Error("search needs a query, an image or both");
  const catalog: Record<string, unknown> = {
    filters: { ships_to: { country: q.country }, available: true },
    context: { address_country: q.country },
    pagination: { limit: q.limit ?? 8 },
  };
  if (q.query) catalog.query = q.query;
  if (q.image) catalog.like = [{ image: { content_type: q.image.contentType, data: q.image.base64 } }];
  return { jsonrpc: "2.0", method: "tools/call", id: 1, params: { name: "search_catalog", arguments: { meta: { "ucp-agent": { profile } }, catalog } } };
}

interface RawVariant {
  url?: string;
  price?: { amount?: number; currency?: string };
  availability?: { available?: boolean };
  media?: { url?: string }[];
  seller?: { name?: string };
  condition?: string[];
}
interface RawProduct {
  id?: string;
  title?: string;
  media?: { url?: string }[];
  variants?: RawVariant[];
}

const host = (url: string) => {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
};

/** Turns the catalog's answer into candidates. Drops development stores, unavailable variants and anything without a price or link. */
export function parseCatalog(raw: string): Candidate[] {
  const body = JSON.parse(raw) as { error?: { message?: string; data?: { content?: string } }; result?: { isError?: boolean; structuredContent?: unknown; content?: { text?: string }[] } };
  if (body.error) throw new Error(`Shopify catalog: ${body.error.message ?? "error"}${body.error.data?.content ? ` (${body.error.data.content})` : ""}`);
  if (body.result?.isError) throw new Error(`Shopify catalog: ${body.result.content?.[0]?.text ?? "tool error"}`);
  const content = (body.result?.structuredContent ?? JSON.parse(body.result?.content?.[0]?.text ?? "{}")) as { products?: RawProduct[] };
  const out: Candidate[] = [];
  for (const p of content.products ?? []) {
    const v = p.variants?.find((x) => x.availability?.available !== false && typeof x.price?.amount === "number" && x.url);
    if (!v || !p.id || !p.title) continue;
    const url = v.url!;
    if (host(url).endsWith(".myshopify.com") || !url.startsWith("https://")) continue;
    out.push({
      id: p.id,
      title: p.title,
      store: v.seller?.name ?? host(url),
      url,
      imageUrl: v.media?.[0]?.url ?? p.media?.[0]?.url ?? null,
      amount: v.price!.amount!,
      currency: v.price!.currency ?? "USD",
      condition: v.condition ?? [],
    });
  }
  return out;
}

export async function searchCatalog(q: CatalogQuery, fetcher: Fetch, profile = EXAMPLE_PROFILE): Promise<Candidate[]> {
  const res = await fetcher(CATALOG_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify(catalogRequest(q, profile)),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Shopify catalog answered ${res.status}`);
  return parseCatalog(text);
}

/** A smaller copy of a Shopify CDN image, for the visual check. Other hosts are left alone. */
export const thumb = (url: string, width = 256) => (host(url) === "cdn.shopify.com" ? `${url}${url.includes("?") ? "&" : "?"}width=${width}` : url);
