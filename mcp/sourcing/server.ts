import { findListings, type FindQuery } from "./find";
import { EXAMPLE_PROFILE, type Fetch } from "./shopify";

/**
 * The `sourcing` MCP server over stdio (newline-delimited JSON-RPC), registered in .kiro/settings/mcp.json.
 * Run: npx --yes tsx mcp/sourcing/server.ts
 * Env (all optional): SOURCING_LIVE=0 turns the live Shopify source off; UCP_AGENT_PROFILE names the agent profile.
 * The Shopify Global Catalog needs no key. No key is read, logged or sent by this server.
 */

interface Stdio {
  stdin: { setEncoding(e: "utf8"): void; on(ev: "data", fn: (chunk: string) => void): void };
  stdout: { write(s: string): void };
  env: Record<string, string | undefined>;
}
const proc = (globalThis as unknown as { process: Stdio }).process;

export const TOOLS = [
  {
    name: "find_listings",
    description:
      'Find where to buy one material or costume piece. Returns priced listings first (cheapest first), then plain search links. Each listing has kind "live" (fetched from the Shopify Global Catalog just now; quote it for at most 10 minutes), "seeded" (written by hand; capturedAt is that date) or "search" (a store search link with no price), plus source, URL and capturedAt. Never returns an estimated price.',
    inputSchema: {
      type: "object",
      required: ["query", "unit", "country"],
      properties: {
        query: { type: "string", description: 'What to find, in plain words, e.g. "black felt witch hat".' },
        unit: { type: "string", enum: ["sheet", "m2", "m", "ml", "g", "piece"], description: "The unit the material is used in." },
        country: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2 country the shop must ship to. Never assume one." },
        max: { type: "number", description: "Most priced listings to return (default 5, at most 20)." },
      },
    },
  },
];

export async function callTool(name: string, args: FindQuery) {
  if (name !== "find_listings") throw new Error(`unknown tool ${name}`);
  const liveOn = proc.env.SOURCING_LIVE !== "0";
  return findListings(args, { ...(liveOn ? { fetch: fetch as unknown as Fetch } : {}), profile: proc.env.UCP_AGENT_PROFILE ?? EXAMPLE_PROFILE });
}

interface Rpc {
  id?: number | string;
  method: string;
  params?: { name?: string; arguments?: FindQuery };
}

export async function answer(msg: Rpc): Promise<unknown> {
  switch (msg.method) {
    case "initialize":
      return { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "sourcing", version: "0.2.0" } };
    case "tools/list":
      return { tools: TOOLS };
    case "tools/call": {
      const result = await callTool(msg.params?.name ?? "", (msg.params?.arguments ?? {}) as FindQuery);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
    case "ping":
      return {};
    default:
      throw Object.assign(new Error(`method not found: ${msg.method}`), { code: -32601 });
  }
}

function serve() {
  let buffer = "";
  const send = (o: unknown) => proc.stdout.write(`${JSON.stringify(o)}\n`);
  proc.stdin.setEncoding("utf8");
  proc.stdin.on("data", (chunk) => {
    buffer += chunk;
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      let msg: Rpc;
      try {
        msg = JSON.parse(line) as Rpc;
      } catch {
        send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } });
        continue;
      }
      if (msg.id === undefined) continue; // a notification, such as notifications/initialized
      answer(msg).then(
        (result) => send({ jsonrpc: "2.0", id: msg.id, result }),
        (e: Error & { code?: number }) =>
          msg.method === "tools/call"
            ? send({ jsonrpc: "2.0", id: msg.id, result: { isError: true, content: [{ type: "text", text: e.message }] } })
            : send({ jsonrpc: "2.0", id: msg.id, error: { code: e.code ?? -32603, message: e.message } }),
      );
    }
  });
}

if (proc.env.VITEST === undefined) serve();
