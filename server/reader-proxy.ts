// Local reader proxy. Plain node http, bound to loopback only. Run: npm run reader:server
// The key comes from POST /key (held in memory, never written, never logged, never echoed) or, as a fallback,
// from env OPENROUTER_API_KEY. A pasted key beats the env key. The key only ever leaves this process in the
// Authorization header of the call to OpenRouter.
// Validation and the OpenRouter call are shared with the Vercel function (api/read.ts) through server/openrouter.ts.
import { createServer } from "node:http";
import { DEFAULT_MODEL, answerJson, askModel, checkReadBody } from "./openrouter.ts";

export { DEFAULT_MODEL, OPENROUTER_URL, UPSTREAM_TIMEOUT_MS } from "./openrouter.ts";
export const HOST = "127.0.0.1";
export const DEFAULT_PORT = 8787;
export const MAX_BODY_BYTES = 8 * 1024 * 1024;
const MAX_KEY_CHARS = 512;
const ORIGIN_OK = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export interface ProxyDeps {
  fetch: typeof fetch;
  env: Record<string, string | undefined>;
}
export interface ProxyRequest {
  method: string;
  path: string;
  origin: string | undefined;
  body: string;
  /** set by the node adapter when the body went over the limit. */
  tooBig?: boolean;
}
export interface ProxyResponse {
  status: number;
  headers: Record<string, string>;
  json: unknown;
}

export function createProxy(deps: ProxyDeps) {
  let memoryKey = "";
  const envKey = () => (deps.env.OPENROUTER_API_KEY ?? "").trim();
  // A pasted key beats the env key; env is only the fallback.
  const activeKey = () => memoryKey || envKey();
  const source = () => (memoryKey ? "memory" : envKey() ? "env" : null);

  async function handle(req: ProxyRequest): Promise<ProxyResponse> {
    const originOk = req.origin !== undefined && ORIGIN_OK.test(req.origin);
    const headers: Record<string, string> = { "content-type": "application/json", "cache-control": "no-store" };
    if (originOk) {
      headers["access-control-allow-origin"] = req.origin!;
      headers["access-control-allow-methods"] = "GET, POST, OPTIONS";
      headers["access-control-allow-headers"] = "content-type";
      headers["vary"] = "Origin";
    }
    const reply = (status: number, json: unknown): ProxyResponse => ({ status, headers, json });

    // A page from another origin must not use or change the key. Requests with no Origin (curl, tests) pass.
    if (req.origin !== undefined && !originOk) return reply(403, { error: "origin not allowed" });
    if (req.method === "OPTIONS") return reply(204, null);
    if (req.tooBig || req.body.length > MAX_BODY_BYTES) return reply(413, { error: "body too large (limit 8 MB)" });

    if (req.method === "GET" && req.path === "/status") return reply(200, { hasKey: activeKey() !== "", source: source() });

    if (req.method === "POST" && req.path === "/key") {
      let body: unknown;
      try {
        body = JSON.parse(req.body);
      } catch {
        return reply(400, { error: "body is not JSON" });
      }
      const raw = (body as { key?: unknown } | null)?.key;
      if (typeof raw !== "string") return reply(400, { error: 'send {"key": string}; empty clears it' });
      const key = raw.trim();
      if (key.length > MAX_KEY_CHARS || /[\s\u0000-\u001f]/.test(key)) return reply(400, { error: "that does not look like a key" });
      memoryKey = key;
      return reply(200, { ok: true, hasKey: activeKey() !== "" });
    }

    if (req.method === "POST" && req.path === "/read") {
      const body = checkReadBody(req.body);
      if (!body.ok) return reply(body.status, { error: body.error });
      const key = activeKey();
      if (key === "") return reply(401, { error: "no key: set OPENROUTER_API_KEY on the server" });
      const model = (deps.env.READER_MODEL ?? "").trim() || DEFAULT_MODEL;
      const asked = await askModel(deps.fetch, key, model, body.picture, body.prompt);
      if (!asked.ok) return reply(asked.status, { error: asked.error });
      const json = answerJson(asked.content);
      return json === null ? reply(502, { error: "model answer is not JSON" }) : reply(200, json);
    }
    return reply(404, { error: "not found" });
  }
  return { handle };
}

/** Starts the proxy on loopback. Port 0 picks a free port. Logs nothing. */
export function startServer(deps: ProxyDeps, port = DEFAULT_PORT) {
  const proxy = createProxy(deps);
  const server = createServer((req, res) => {
    const chunks: string[] = [];
    const decoder = new TextDecoder();
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size <= MAX_BODY_BYTES) chunks.push(decoder.decode(c, { stream: true }));
    });
    req.on("error", () => res.end());
    req.on("end", () => {
      const origin = req.headers.origin;
      void proxy
        .handle({
          method: req.method ?? "GET",
          path: (req.url ?? "/").split("?")[0]!,
          origin: typeof origin === "string" ? origin : undefined,
          body: chunks.join(""),
          tooBig: size > MAX_BODY_BYTES,
        })
        .catch((): ProxyResponse => ({ status: 500, headers: { "content-type": "application/json" }, json: { error: "proxy error" } }))
        .then((r) => {
          res.writeHead(r.status, r.headers);
          res.end(r.json === null ? "" : JSON.stringify(r.json));
        });
    });
  });
  return new Promise<{ port: number; close: () => Promise<void> }>((resolve) => {
    server.listen(port, HOST, () => {
      const a = server.address();
      resolve({ port: typeof a === "object" && a ? a.port : port, close: () => new Promise((r) => server.close(() => r())) });
    });
  });
}

if (process.argv[1]?.endsWith("reader-proxy.ts")) {
  const port = Number(process.env.READER_PORT) || DEFAULT_PORT;
  void startServer({ fetch, env: process.env }, port).then((s) => console.log(`reader proxy listening on port ${s.port} (key: env OPENROUTER_API_KEY or a pasted key)`));
}
