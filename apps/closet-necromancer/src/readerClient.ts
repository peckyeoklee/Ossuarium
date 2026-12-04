// Picks how an uploaded photo gets read, then hands the engine's aiReader a transport for it.
// The prompt and the parsing of the answer are the engine's (core/readers/ai.ts), so every route is the same reader.
// Routes, in order:
//   hosted   same-origin /api/read with a key set on the server (the Vercel function, api/read.ts)
//   local    the local reader proxy (npm run reader:server, 127.0.0.1:8787), only tried when the page is on localhost
//   own-key  a key the user pasted: kept in memory by the caller, sent only to openrouter.ai, straight from the browser
//   none     no way to read; the app asks for a key and samples keep working
// Nothing here touches localStorage, cookies or the URL, and this app ships no key.
import type { Transport } from "../../../core/readers/ai";
import { DEFAULT_MODEL, MAX_PICTURE_BYTES, askModel } from "../../../server/openrouter";

export const PROXY_URL = "http://localhost:8787";
export const HOSTED_PATH = "/api/read";
export { MAX_PICTURE_BYTES };
const PROBE_TIMEOUT_MS = 4_000;

export type Route = "hosted" | "local" | "own-key" | "none";
export type ProxyStatus = { up: false } | { up: true; hasKey: boolean; source: "memory" | "env" | null };

export const isLocalHost = (hostname: string) => hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";

/** True when a same-origin /api/read answers and says it has a key. A static host answers 404, so false. */
export async function hostedHasKey(origin: string, f: typeof fetch = fetch): Promise<boolean> {
  try {
    const r = await f(`${origin}${HOSTED_PATH}`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    if (!r.ok || !(r.headers.get("content-type") ?? "").includes("application/json")) return false;
    const j = (await r.json()) as { ok?: unknown; hasKey?: unknown };
    return j.ok === true && j.hasKey === true;
  } catch {
    return false;
  }
}

export async function getStatus(f: typeof fetch = fetch): Promise<ProxyStatus> {
  try {
    const r = await f(`${PROXY_URL}/status`, { signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });
    const j = (await r.json()) as { hasKey?: unknown; source?: "memory" | "env" | null };
    return { up: true, hasKey: j.hasKey === true, source: j.source ?? null };
  } catch {
    return { up: false };
  }
}

/** Where this upload should go. `ownKey` is the pasted key or "". */
export async function chooseRoute(opts: { origin: string; hostname: string; ownKey: string; fetch?: typeof fetch }): Promise<Route> {
  const f = opts.fetch ?? fetch;
  if (await hostedHasKey(opts.origin, f)) return "hosted";
  if (isLocalHost(opts.hostname)) {
    const s = await getStatus(f);
    if (s.up && s.hasKey) return "local";
  }
  return opts.ownKey !== "" ? "own-key" : "none";
}

/** A pasted key, trimmed; null when it cannot be a key (empty, spaces inside, far too short or long). */
export function cleanKey(raw: string): string | null {
  const k = raw.trim();
  return k.length >= 16 && k.length <= 512 && !/\s/.test(k) ? k : null;
}

/** Sends the key once to the local proxy. An empty string clears it. Returns whether the proxy now has a key. */
export async function sendKey(key: string, f: typeof fetch = fetch): Promise<boolean> {
  const r = await f(`${PROXY_URL}/key`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; hasKey?: boolean; error?: string };
  if (!r.ok || j.ok !== true) throw new Error(j.error ?? `the local reader answered ${r.status}`);
  return j.hasKey === true;
}

const postJson =
  (url: string, who: string, f: typeof fetch): Transport =>
  async ({ picture, prompt }) => {
    const r = await f(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ picture, prompt }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) throw new Error(j.error ?? `${who} answered ${r.status}`);
    return j;
  };

/** Transport for the engine's aiReader: POST /read on the local proxy. */
export const proxyTransport = (f: typeof fetch = fetch): Transport => postJson(`${PROXY_URL}/read`, "the local reader", f);

/** Transport for the same-origin Vercel function. */
export const hostedTransport = (origin: string, f: typeof fetch = fetch): Transport => postJson(`${origin}${HOSTED_PATH}`, "the reader", f);

/** Transport that calls openrouter.ai straight from the browser with the user's own key. The key goes nowhere else. */
export const ownKeyTransport =
  (key: string, f: typeof fetch = fetch): Transport =>
  async ({ picture, prompt }) => {
    const asked = await askModel(f, key, DEFAULT_MODEL, picture, prompt);
    if (!asked.ok) throw new Error(asked.error);
    return asked.content;
  };

export function transportFor(route: Exclude<Route, "none">, opts: { origin: string; ownKey: string; fetch?: typeof fetch }): Transport {
  const f = opts.fetch ?? fetch;
  if (route === "hosted") return hostedTransport(opts.origin, f);
  if (route === "local") return proxyTransport(f);
  return ownKeyTransport(opts.ownKey, f);
}

/** Why a reading failed, in a few plain words for the hint under the picker, or null for a generic failure. */
export function explain(error: unknown): { text: string; badKey: boolean } | null {
  const m = error instanceof Error ? error.message : String(error);
  if (/key refused|\b401\b/.test(m)) return { text: "OpenRouter refused that key.", badKey: true };
  if (/no credit|\b402\b/.test(m)) return { text: "That key has no credit left on OpenRouter.", badKey: true };
  if (/rate limited|too many|\b429\b/.test(m)) return { text: "Too many readings in a short while. Wait a few minutes and try again.", badKey: false };
  if (/longer than|timed out|timeout/i.test(m)) return { text: "The model took too long to answer.", badKey: false };
  if (/over 4 MB/.test(m)) return { text: "That picture is too big to send, even after shrinking it.", badKey: false };
  return null;
}
