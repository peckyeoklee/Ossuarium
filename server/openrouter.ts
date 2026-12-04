// One way to ask OpenRouter for a reading, shared by the local proxy (server/reader-proxy.ts), the Vercel function
// (api/read.ts) and the browser's "use your own key" path (apps/closet-necromancer/src/readerClient.ts).
// No node APIs, no key held here: the caller passes the key for one call and it only goes in the Authorization header.
// The prompt and the parsing of the model's answer live in core/readers/ai.ts, so there is one reader.
// It imports nothing, so it loads the same way under node (reader-proxy.ts), Vercel (api/read.ts) and Vite.

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const DEFAULT_MODEL = "openai/gpt-4o-mini"; // any vision model; the servers read env READER_MODEL
export const UPSTREAM_TIMEOUT_MS = 30_000;
/** The picture as sent (a data URL) may be at most 4 MB. The browser shrinks photos well below this first. */
export const MAX_PICTURE_BYTES = 4 * 1024 * 1024;
export const MAX_PROMPT_CHARS = 20_000;
export const PICTURE_OK = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export type Checked = { ok: true; picture: string; prompt: string } | { ok: false; status: number; error: string };

/** Checks a POST /read body: {"picture": data URL, "prompt": string}. */
export function checkReadBody(body: string): Checked {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return { ok: false, status: 400, error: "body is not JSON" };
  }
  const { picture, prompt } = (json ?? {}) as { picture?: unknown; prompt?: unknown };
  if (typeof picture === "string" && picture.length > MAX_PICTURE_BYTES) return { ok: false, status: 413, error: "picture is over 4 MB" };
  if (typeof picture !== "string" || !PICTURE_OK.test(picture)) return { ok: false, status: 400, error: "picture must be a png, jpeg or webp data URL" };
  if (typeof prompt !== "string" || prompt === "" || prompt.length > MAX_PROMPT_CHARS) return { ok: false, status: 400, error: "prompt is missing or too long" };
  return { ok: true, picture, prompt };
}

/** The chat request for one picture and one prompt. */
export function modelRequest(key: string, model: string, picture: string, prompt: string): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: picture } }] }],
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  };
}

export type Asked = { ok: true; content: string } | { ok: false; status: number; error: string };

/**
 * Calls OpenRouter and returns the model's text answer. Errors never include the upstream body or the key,
 * only the upstream status.
 */
export async function askModel(f: typeof fetch, key: string, model: string, picture: string, prompt: string): Promise<Asked> {
  let upstream: Response;
  try {
    upstream = await f(OPENROUTER_URL, modelRequest(key, model, picture, prompt));
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    return { ok: false, status: timedOut ? 504 : 502, error: timedOut ? "the model took longer than 30 s" : "could not reach the model service" };
  }
  if (!upstream.ok) {
    const why = upstream.status === 401 ? " (key refused)" : upstream.status === 402 ? " (no credit on this key)" : upstream.status === 429 ? " (rate limited)" : "";
    return { ok: false, status: 502, error: `model service answered ${upstream.status}${why}` };
  }
  let content: unknown;
  try {
    content = ((await upstream.json()) as { choices?: { message?: { content?: unknown } }[] }).choices?.[0]?.message?.content;
  } catch {
    return { ok: false, status: 502, error: "model service answered with bad JSON" };
  }
  if (typeof content !== "string") return { ok: false, status: 502, error: "model answer has no text" };
  return { ok: true, content };
}

/** The model's text as JSON (a fenced ```json block is allowed). Null when it is not JSON. */
export function answerJson(content: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
  try {
    return JSON.parse((fenced ? fenced[1]! : content).trim());
  } catch {
    return null;
  }
}
