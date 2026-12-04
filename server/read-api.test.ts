import { afterEach, describe, expect, it, vi } from "vitest";
import { OPENROUTER_URL } from "./openrouter";
import { RATE_LIMIT, RATE_WINDOW_MS, createReadApi } from "./read-api";

const KEY = "env-key-abc";
const PIC = "data:image/jpeg;base64,AAAA";
const SITE = "https://skeleton.example";
const answer = { parts: [{ id: "a", category: "x", label: "A", confidence: 0.9, parent: null, copies: 1 }] };

const okFetch = () =>
  vi.fn(async (_url: unknown, _init?: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: "```json\n" + JSON.stringify(answer) + "\n```" } }] }), { status: 200 }));
const post = (body: unknown, opts: { origin?: string | null; ip?: string } = {}) => {
  const headers: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": `${opts.ip ?? "1.2.3.4"}, 10.0.0.1` };
  if (opts.origin !== null) headers.origin = opts.origin ?? SITE;
  return new Request(`${SITE}/api/read`, { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });
};
const api = (f = okFetch(), env: Record<string, string> = { OPENROUTER_API_KEY: KEY }, now?: () => number) => ({ f, handle: createReadApi({ fetch: f as unknown as typeof fetch, env, now }) });

afterEach(() => vi.restoreAllMocks());

describe("hosted reader /api/read", () => {
  it("reads with the env key and never echoes or logs it", async () => {
    const logs = [vi.spyOn(console, "log"), vi.spyOn(console, "error"), vi.spyOn(console, "warn")];
    const { f, handle } = api();
    const r = await handle(post({ picture: PIC, prompt: "go" }));
    const text = await r.text();
    expect(r.status).toBe(200);
    expect(JSON.parse(text)).toEqual(answer);
    expect(text).not.toContain(KEY);
    expect(f.mock.calls[0]![0]).toBe(OPENROUTER_URL);
    expect((f.mock.calls[0]![1] as { headers: Record<string, string> }).headers.authorization).toBe(`Bearer ${KEY}`);
    for (const l of logs) expect(l).not.toHaveBeenCalled();
  });

  it("GET tells the app whether a key is configured, without the key", async () => {
    const withKey = await api().handle(new Request(`${SITE}/api/read`));
    const body = await withKey.text();
    expect(JSON.parse(body)).toEqual({ ok: true, hasKey: true });
    expect(body).not.toContain(KEY);
    expect(await (await api(okFetch(), {}).handle(new Request(`${SITE}/api/read`))).json()).toEqual({ ok: true, hasKey: false });
  });

  it("no key configured: 503 with a clear message and no upstream call", async () => {
    const { f, handle } = api(okFetch(), {});
    const r = await handle(post({ picture: PIC, prompt: "go" }));
    expect(r.status).toBe(503);
    expect(((await r.json()) as { error: string }).error).toMatch(/own OpenRouter key/);
    expect(f).not.toHaveBeenCalled();
  });

  it("refuses a foreign or missing origin, allows ALLOWED_ORIGINS", async () => {
    const { f, handle } = api();
    expect((await handle(post({ picture: PIC, prompt: "go" }, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await handle(post({ picture: PIC, prompt: "go" }, { origin: null }))).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
    const other = api(okFetch(), { OPENROUTER_API_KEY: KEY, ALLOWED_ORIGINS: "https://friend.example" });
    expect((await other.handle(post({ picture: PIC, prompt: "go" }, { origin: "https://friend.example" }))).status).toBe(200);
  });

  it("caps the picture at 4 MB and checks its type", async () => {
    const { f, handle } = api();
    const big = `data:image/jpeg;base64,${"A".repeat(4 * 1024 * 1024)}`;
    expect((await handle(post({ picture: big, prompt: "go" }))).status).toBe(413);
    expect((await handle(post({ picture: "http://x/y.png", prompt: "go" }))).status).toBe(400);
    expect((await handle(post("not json"))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });

  it("limits each IP to RATE_LIMIT reads per window", async () => {
    let t = 1_000_000;
    const { handle } = api(okFetch(), { OPENROUTER_API_KEY: KEY }, () => t);
    for (let i = 0; i < RATE_LIMIT; i++) expect((await handle(post({ picture: PIC, prompt: "go" }))).status).toBe(200);
    const blocked = await handle(post({ picture: PIC, prompt: "go" }));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await handle(post({ picture: PIC, prompt: "go" }, { ip: "5.6.7.8" }))).status).toBe(200);
    t += RATE_WINDOW_MS + 1;
    expect((await handle(post({ picture: PIC, prompt: "go" }))).status).toBe(200);
  });

  it("maps upstream failures to clear errors without the upstream body", async () => {
    const refused = await api(vi.fn(async () => new Response(`secret ${KEY}`, { status: 401 }))).handle(post({ picture: PIC, prompt: "go" }));
    expect(refused.status).toBe(502);
    const text = await refused.text();
    expect(text).toContain("key refused");
    expect(text).not.toContain(KEY);
    const garbage = await api(vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "no json" } }] })))).handle(post({ picture: PIC, prompt: "go" }));
    expect(garbage.status).toBe(502);
    expect((await api().handle(new Request(`${SITE}/api/read`, { method: "DELETE" }))).status).toBe(405);
  });
});
