import { searchCatalog, thumb, type Candidate, type Fetch } from "./shopify";

/**
 * Finds products that look like one part of a costume: the part's crop and the reader's words go to the Shopify
 * catalog together, then a vision model compares the crop with each candidate's photo and keeps the closest.
 * Prices are live and never cached for more than 10 minutes (Shopify's catalog usage guidelines).
 */

export interface Match extends Candidate {
  /** 0–1, from the visual check; null when the check did not run. */
  score: number | null;
  /** The visual check's short reason, such as "same shape, darker brown". */
  why: string | null;
}

export interface FindResult {
  matches: Match[];
  source: "Shopify Global Catalog";
  capturedAt: string;
  /** "checked" when a vision model compared the photos; "catalog" when only the catalog's own ranking was used. */
  ranking: "checked" | "catalog";
  note: string | null;
  /** The visual check's cost in US dollars, when reported. */
  cost: number | null;
}

export interface FindQuery {
  label: string;
  country: string;
  crop?: { contentType: string; base64: string };
  /** How many matches to keep (default 3). */
  keep?: number;
}

/** A vision model call: the crop first, then the candidate photos by URL, in order. Returns the model's text. */
export type VisionCall = (req: { system: string; prompt: string; images: string[] }) => Promise<{ text: string; cost: number | null }>;

export interface Deps {
  fetch: Fetch;
  vision?: VisionCall;
  profile?: string;
  now?: () => Date;
}

export const MIN_SCORE = 0.45;
const TTL_MS = 10 * 60 * 1000;

export const CHECK_SYSTEM =
  "You compare costume pieces with shop products. Judge only how well each product would recreate the look of the piece: type of item, shape, colour, material and style. Ignore the background, the model and the photo quality. Answer with JSON only.";

export function checkPrompt(label: string, candidates: readonly Candidate[]) {
  const list = candidates.map((c, i) => `${i + 2}. ${c.title}`).join("\n");
  return `Image 1 is "${label}", cut from a costume photo. Images 2 to ${candidates.length + 1} are shop products:\n${list}\n\nScore each product from 0 to 1 for how closely it matches image 1 (1 = the same item, 0.5 = same kind of item with a different look, 0 = a different kind of item). Reply as {"scores":[{"image":2,"score":0.8,"why":"under 8 words"}]}.`;
}

/** Reads the scores, tolerating loose JSON (models sometimes put quotes inside "why"). */
export function parseScores(text: string, count: number): Map<number, { score: number; why: string }> {
  const out = new Map<number, { score: number; why: string }>();
  const entry = /"image"\s*:\s*(\d+)\s*,\s*"score"\s*:\s*([0-9.]+)(?:\s*,\s*"why"\s*:\s*"((?:[^"\\]|\\.)*?)"\s*[,}])?/g;
  for (const m of text.matchAll(entry)) {
    const k = Number(m[1]) - 2;
    const score = Number(m[2]);
    if (k >= 0 && k < count && Number.isFinite(score)) out.set(k, { score: Math.min(1, Math.max(0, score)), why: (m[3] ?? "").replace(/\\"/g, '"').slice(0, 80) });
  }
  if (out.size === 0) throw new Error("the visual check gave no scores");
  return out;
}

/** Puts first the cheapest match that looks nearly as close as the best one; the rest follow by score. */
export function chooseFirst(matches: Match[], within = 0.1): Match[] {
  const best = matches[0]?.score ?? null;
  if (best === null) return matches;
  const near = matches.filter((m) => (m.score ?? 0) >= best - within).sort((a, b) => a.amount - b.amount)[0]!;
  return [near, ...matches.filter((m) => m !== near)];
}

const cache = new Map<string, { at: number; result: FindResult }>();
const keyOf = (q: FindQuery) => `${q.country}|${q.label.toLowerCase()}|${q.crop ? q.crop.base64.length + ":" + q.crop.base64.slice(-64) : "-"}`;

export async function findMatches(q: FindQuery, deps: Deps): Promise<FindResult> {
  const now = deps.now ?? (() => new Date());
  const key = keyOf(q);
  const hit = cache.get(key);
  if (hit && now().getTime() - hit.at < TTL_MS) return hit.result;

  const keep = q.keep ?? 3;
  const candidates = await searchCatalog({ query: q.label, image: q.crop, country: q.country, limit: 8 }, deps.fetch, deps.profile);
  const base = { source: "Shopify Global Catalog" as const, capturedAt: now().toISOString() };
  let result: FindResult;
  const withPhotos = candidates.filter((c) => c.imageUrl);
  if (!deps.vision || !q.crop || withPhotos.length === 0) {
    result = { ...base, matches: candidates.slice(0, keep).map((c) => ({ ...c, score: null, why: null })), ranking: "catalog", note: candidates.length ? null : "no product found", cost: null };
  } else {
    try {
      const { text, cost } = await deps.vision({
        system: CHECK_SYSTEM,
        prompt: checkPrompt(q.label, withPhotos),
        images: [`data:${q.crop.contentType};base64,${q.crop.base64}`, ...withPhotos.map((c) => thumb(c.imageUrl!))],
      });
      const scores = parseScores(text, withPhotos.length);
      const matches = withPhotos
        .map((c, i) => ({ ...c, score: scores.get(i)?.score ?? 0, why: scores.get(i)?.why ?? null }))
        .filter((m) => m.score >= MIN_SCORE)
        .sort((a, b) => b.score - a.score || a.amount - b.amount)
        .slice(0, keep);
      result = { ...base, matches: chooseFirst(matches), ranking: "checked", note: matches.length ? null : "nothing in the catalog looks close enough", cost };
    } catch (e) {
      // The check failed: fall back to the catalog's own order, and say so.
      result = {
        ...base,
        matches: candidates.slice(0, keep).map((c) => ({ ...c, score: null, why: null })),
        ranking: "catalog",
        note: `visual check failed: ${e instanceof Error ? e.message : String(e)}`,
        cost: null,
      };
    }
  }
  cache.set(key, { at: now().getTime(), result });
  return result;
}

export const clearCache = () => cache.clear();
