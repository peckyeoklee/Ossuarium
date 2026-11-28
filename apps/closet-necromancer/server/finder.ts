import { loadEnv } from "../../../evals/costume/openrouter";
import { findMatches, type FindResult } from "../../../mcp/sourcing/find";
import { openRouterVision } from "../../../mcp/sourcing/openrouter";
import { EXAMPLE_PROFILE } from "../../../mcp/sourcing/shopify";

/**
 * Server side of "find it online" for the dev server: the same `findMatches` the sourcing MCP server exposes.
 * The OpenRouter key for the visual check stays here. Crops are used for one search and never stored.
 */
export async function find(body: { label?: unknown; country?: unknown; crop?: { contentType?: unknown; base64?: unknown } }): Promise<FindResult> {
  loadEnv();
  const label = typeof body.label === "string" ? body.label.slice(0, 120) : "";
  const country = typeof body.country === "string" ? body.country : "";
  if (!label) throw new Error("send the part's label");
  if (!/^[A-Z]{2}$/.test(country)) throw new Error("send a two-letter country code");
  const crop =
    body.crop && typeof body.crop.base64 === "string" && /^image\/(jpeg|png|webp)$/.test(String(body.crop.contentType))
      ? { contentType: String(body.crop.contentType), base64: body.crop.base64 }
      : undefined;
  const key = process.env.OPENROUTER_API_KEY;
  return findMatches(
    { label, country, ...(crop ? { crop } : {}) },
    {
      fetch: fetch as never,
      ...(key ? { vision: openRouterVision(process.env.MATCH_MODEL ?? "anthropic/claude-haiku-5.5", key) } : {}),
      profile: process.env.UCP_AGENT_PROFILE ?? EXAMPLE_PROFILE,
    },
  );
}
