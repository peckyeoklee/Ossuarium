import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_BODY_BYTES, OPENROUTER_URL, createProxy, startServer, type ProxyRequest } from "./reader-proxy";

const KEY = "test-key-123";
const ENV_KEY = "env-key-999";
const PIC = "data:image/png;base64,AAAA";
const ORIGIN = "http://localhost:5173";
const answer = { parts: [{ id: "a", category: "x", label: "A", confidence: 0.9, parent: null, copies: 1 }] };

const okFetch = () =>
  vi.fn(async (_url: unknown, _init?: unknown) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }), { status: 200 }));
const post = (path: string, json: unknown, origin: string | undefined = ORIGIN): ProxyRequest => ({ method: "POST", path, origin, body: JSON.stringify(json) });
const authOf = (f: ReturnType<typeof okFetch>) => (f.mock.calls[0]![1] as { headers: Record<string, string> }).headers.authorization;

afterEach(() => vi.restoreAllMocks());

describe("reader proxy", () => {
  it("uses the pasted key in the Authorization header, and never returns or logs it", async () => {
    const logs = [vi.spyOn(console, "log"), vi.spyOn(console, "error"), vi.spyOn(console, "warn")];
    const f = okFetch();
    const p = createProxy({ fetch: f as unknown as typeof fetch, env: {} });
    const seen: unknown[] = [];
    seen.push(await p.handle(post("/key", { key: KEY })));
    seen.push(await p.handle({ method: "GET", path: "/status", origin: ORIGIN, body: "" }));
    const read = await p.handle(post("/read", { picture: PIC, prompt: "go" }));
    seen.push(read);
    expect(read.status).toBe(200);
    expect(read.json).toEqual(answer);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0]![0]).toBe(OPENROUTER_URL);
    expect(authOf(f)).toBe(`Bearer ${KEY}`);
    expect(JSON.stringify(seen)).not.toContain(KEY);
    for (const l of logs) expect(l).not.toHaveBeenCalled();
  });

  it("pasted key beats the env key; env is the fallback; Forget falls back to env", async () => {
    const f = okFetch();
    const p = createProxy({ fetch: f as unknown as typeof fetch, env: { OPENROUTER_API_KEY: ENV_KEY } });
    await p.handle(post("/read", { picture: PIC, prompt: "go" }));
    expect(authOf(f)).toBe(`Bearer ${ENV_KEY}`);
    await p.handle(post("/key", { key: KEY }));
    await p.handle(post("/read", { picture: PIC, prompt: "go" }));
    expect((f.mock.calls[1]![1] as { headers: Record<string, string> }).headers.authorization).toBe(`Bearer ${KEY}`);
    await p.handle(post("/key", { key: "" }));
    await p.handle(post("/read", { picture: PIC, prompt: "go" }));
    expect((f.mock.calls[2]![1] as { headers: Record<string, string> }).headers.authorization).toBe(`Bearer ${ENV_KEY}`);
  });

  it("/status and /key have the agreed shape; no key means 401 and no upstream call", async () => {
    const f = okFetch();
    const p = createProxy({ fetch: f as unknown as typeof fetch, env: {} });
    const status = () => p.handle({ method: "GET", path: "/status", origin: undefined, body: "" });
    expect((await status()).json).toEqual({ hasKey: false, source: null });
    expect((await p.handle(post("/read", { picture: PIC, prompt: "go" }))).status).toBe(401);
    expect(f).not.toHaveBeenCalled();
    expect((await p.handle(post("/key", { key: KEY }))).json).toEqual({ ok: true, hasKey: true });
    expect((await status()).json).toEqual({ hasKey: true, source: "memory" });
    expect((await p.handle(post("/key", { key: "" }))).json).toEqual({ ok: true, hasKey: false });
    expect((await status()).json).toEqual({ hasKey: false, source: null });
    expect((await p.handle(post("/key", { key: "has space" }))).status).toBe(400);
  });

  it("refuses an oversize body, a bad picture, and a foreign origin", async () => {
    const f = okFetch();
    const p = createProxy({ fetch: f as unknown as typeof fetch, env: { OPENROUTER_API_KEY: ENV_KEY } });
    expect((await p.handle({ method: "POST", path: "/read", origin: ORIGIN, body: "x".repeat(MAX_BODY_BYTES + 1) })).status).toBe(413);
    expect((await p.handle({ method: "POST", path: "/read", origin: ORIGIN, body: "{}", tooBig: true })).status).toBe(413);
    expect((await p.handle(post("/read", { picture: "http://evil/x.png", prompt: "go" }))).status).toBe(400);
    const foreign = await p.handle(post("/key", { key: KEY }, "https://evil.example"));
    expect(foreign.status).toBe(403);
    expect(foreign.headers["access-control-allow-origin"]).toBeUndefined();
    expect(f).not.toHaveBeenCalled();
  });

  it("answers CORS only for localhost origins", async () => {
    const p = createProxy({ fetch: okFetch() as unknown as typeof fetch, env: {} });
    const r = await p.handle({ method: "OPTIONS", path: "/read", origin: ORIGIN, body: "" });
    expect(r.status).toBe(204);
    expect(r.headers["access-control-allow-origin"]).toBe(ORIGIN);
  });

  it("maps upstream failures to errors without leaking the key or the upstream body", async () => {
    const mk = (fetchImpl: () => Promise<Response>) => createProxy({ fetch: fetchImpl as unknown as typeof fetch, env: { OPENROUTER_API_KEY: KEY } });
    const body = { picture: PIC, prompt: "go" };
    const refused = await mk(async () => new Response(`bad ${KEY}`, { status: 401 })).handle(post("/read", body));
    expect(refused.status).toBe(502);
    expect(JSON.stringify(refused.json)).not.toContain(KEY);
    const timeout = await mk(async () => Promise.reject(Object.assign(new Error("t"), { name: "TimeoutError" }))).handle(post("/read", body));
    expect(timeout.status).toBe(504);
    const garbage = await mk(async () => new Response(JSON.stringify({ choices: [{ message: { content: "no json" } }] }))).handle(post("/read", body));
    expect(garbage.status).toBe(502);
  });

  it("serves over real loopback http with the same behaviour", async () => {
    const f = okFetch();
    const s = await startServer({ fetch: f as unknown as typeof fetch, env: {} }, 0);
    try {
      const base = `http://127.0.0.1:${s.port}`;
      const keyRes = await fetch(`${base}/key`, { method: "POST", headers: { origin: ORIGIN }, body: JSON.stringify({ key: KEY }) });
      expect(await keyRes.json()).toEqual({ ok: true, hasKey: true });
      expect(keyRes.headers.get("access-control-allow-origin")).toBe(ORIGIN);
      const readRes = await fetch(`${base}/read`, { method: "POST", body: JSON.stringify({ picture: PIC, prompt: "go" }) });
      const text = await readRes.text();
      expect(JSON.parse(text)).toEqual(answer);
      expect(text).not.toContain(KEY);
      expect(authOf(f)).toBe(`Bearer ${KEY}`);
      const big = await fetch(`${base}/read`, { method: "POST", body: "x".repeat(MAX_BODY_BYTES + 10) });
      expect(big.status).toBe(413);
    } finally {
      await s.close();
    }
  });
});
