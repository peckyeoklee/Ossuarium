import { readFileSync } from "node:fs";
import { loadEnv } from "../../evals/costume/openrouter";
import { findMatches, type FindQuery } from "./find";
import { openRouterVision } from "./openrouter";
import { EXAMPLE_PROFILE } from "./shopify";

/**
 * The `sourcing` MCP server over stdio (newline-delimited JSON-RPC), registered in .kiro/settings/mcp.json.
 * Kiro calls `find_matches` while developing; the costume app's dev server calls the same `findMatches`.
 * Run: npx tsx mcp/sourcing/server.ts
 */

interface Stdio {
  stdin: { setEncoding(e: "utf8"): void; on(ev: "data", fn: (chunk: string) => void): void };
  stdout: { write(s: string): void };
  env: Record<string, string | undefined>;
}
const proc = (globalThis as unknown as { process: Stdio }).process;

export const TOOLS = [
  {
    name: "find_matches",
    description:
      "Find products in online shops that look like one costume piece. Give the piece's description and, ideally, a cropped picture of it. Returns up to 3 live listings (title, store, price with currency, URL, capture time), ranked by a visual check when a picture is given. Prices are live; never quote them later than 10 minutes after capture.",
    inputSchema: {
      type: "object",
      required: ["label", "country"],
      properties: {
        label: { type: "string", description: 'What the piece is, in plain words, e.g. "brown top hat with feather".' },
        country: { type: "string", pattern: "^[A-Z]{2}$", description: "ISO 3166-1 alpha-2 country the shops must ship to. Never assume one." },
        imagePath: { type: "string", description: "Path to a JPEG or PNG crop of the piece, absolute or relative to the repo root." },
        imageBase64: { type: "string", description: "The crop as base64, instead of imagePath." },
        contentType: { type: "string", description: "MIME type for imageBase64, default image/jpeg." },
      },
    },
  },
];

type Args = { label: string; country: string; imagePath?: string; imageBase64?: string; contentType?: string };

export async function callTool(name: string, args: Args) {
  if (name !== "find_matches") throw new Error(`unknown tool ${name}`);
  loadEnv();
  const key = proc.env.OPENROUTER_API_KEY;
  const crop = args.imagePath
    ? { contentType: args.imagePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg", base64: readFileSync(args.imagePath as unknown as URL).toString("base64") }
    : args.imageBase64
      ? { contentType: args.contentType ?? "image/jpeg", base64: args.imageBase64 }
      : undefined;
  const q: FindQuery = { label: args.label, country: args.country, ...(crop ? { crop } : {}) };
  return findMatches(q, {
    fetch: fetch as never,
    ...(key ? { vision: openRouterVision(proc.env.MATCH_MODEL ?? "anthropic/claude-haiku-5.5", key) } : {}),
    profile: proc.env.UCP_AGENT_PROFILE ?? EXAMPLE_PROFILE,
  });
}

interface Rpc {
  id?: number | string;
  method: string;
  params?: { name?: string; arguments?: Args };
}

async function answer(msg: Rpc): Promise<unknown> {
  switch (msg.method) {
    case "initialize":
      return { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "sourcing", version: "0.1.0" } };
    case "tools/list":
      return { tools: TOOLS };
    case "tools/call": {
      const result = await callTool(msg.params?.name ?? "", msg.params?.arguments as Args);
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
      const msg = JSON.parse(line) as Rpc;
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

serve();
