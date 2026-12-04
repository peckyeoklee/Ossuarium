// The hosted reader behind /api/read (Vercel, see api/read.ts). Web-standard Request in, Response out.
// The key comes from env OPENROUTER_API_KEY only. It is never logged, echoed or sent anywhere but OpenRouter.
//   GET  /api/read  -> {"ok": true, "hasKey": boolean}   (the app asks this first)
//   POST /api/read  {"picture": data URL, "prompt": string} -> the model's JSON answer, or {"error": string}
// Guards: same-origin only (or env ALLOWED_ORIGINS, comma separated), a 4 MB picture cap, and a per-IP limit
// held in this instance's memory (a cold start resets it; it is a speed bump, not a quota).
import { DEFAULT_MODEL, MAX_PICTURE_BYTES, MAX_PROMPT_CHARS, answerJson, askModel, checkReadBody } from "./openrouter.js";

export const RATE_LIMIT = 6;
export const RATE_WINDOW_MS = 10 * 60_000;
const MAX_BODY_BYTES = MAX_PICTURE_BYTES + MAX_PROMPT_CHARS * 4 + 1024;
const MAX_TRACKED_IPS = 5_000;

export interface ReadApiDeps {
  fetch: typeof fetch;
  env: Record<string, string | undefined>;
  now?: () => number;
}

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra },
  });

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0]! : req.headers.get("x-real-ip") ?? "unknown").trim() || "unknown";
}

/** The page's origin must be this deployment (same host) or one listed in ALLOWED_ORIGINS. */
function originAllowed(req: Request, env: ReadApiDeps["env"]): boolean {
  const origin = req.headers.get("origin");
  if (origin === null) return false;
  const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.includes(origin)) return true;
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    return false;
  }
  const self = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  return host === self;
}

export function createReadApi(deps: ReadApiDeps) {
  const now = deps.now ?? Date.now;
  const hits = new Map<string, number[]>();
  const key = () => (deps.env.OPENROUTER_API_KEY ?? "").trim();

  /** Records one read for this IP. Returns the seconds to wait, or 0 when the read may go ahead. */
  function limited(ip: string): number {
    const t = now();
    const recent = (hits.get(ip) ?? []).filter((x) => t - x < RATE_WINDOW_MS);
    if (recent.length >= RATE_LIMIT) {
      hits.set(ip, recent);
      return Math.ceil((recent[0]! + RATE_WINDOW_MS - t) / 1000);
    }
    if (hits.size >= MAX_TRACKED_IPS && !hits.has(ip)) hits.clear();
    hits.set(ip, [...recent, t]);
    return 0;
  }

  return async function handle(req: Request): Promise<Response> {
    if (req.method === "GET") return json(200, { ok: true, hasKey: key() !== "" });
    if (req.method === "OPTIONS") return json(204, null, { allow: "GET, POST, OPTIONS" });
    if (req.method !== "POST") return json(405, { error: "use GET or POST" }, { allow: "GET, POST, OPTIONS" });

    if (!originAllowed(req, deps.env)) return json(403, { error: "origin not allowed: call this from the app's own page" });
    const length = Number(req.headers.get("content-length") ?? "0");
    if (length > MAX_BODY_BYTES) return json(413, { error: "picture is over 4 MB" });
    if (key() === "") return json(503, { error: "this deployment has no reader key; paste your own OpenRouter key in the app, or use a sample" });

    const wait = limited(clientIp(req));
    if (wait > 0) return json(429, { error: `too many readings from your address; try again in ${Math.ceil(wait / 60)} min` }, { "retry-after": String(wait) });

    const text = await req.text();
    if (text.length > MAX_BODY_BYTES) return json(413, { error: "picture is over 4 MB" });
    const body = checkReadBody(text);
    if (!body.ok) return json(body.status, { error: body.error });

    const model = (deps.env.READER_MODEL ?? "").trim() || DEFAULT_MODEL;
    const asked = await askModel(deps.fetch, key(), model, body.picture, body.prompt);
    if (!asked.ok) return json(asked.status, { error: asked.error });
    const answer = answerJson(asked.content);
    return answer === null ? json(502, { error: "model answer is not JSON" }) : json(200, answer);
  };
}
