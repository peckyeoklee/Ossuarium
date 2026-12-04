import { describe, expect, it, vi } from "vitest";
import { aiReader } from "../../../core/readers/ai";
import { OPENROUTER_URL } from "../../../server/openrouter";
import { HOSTED_PATH, PROXY_URL, chooseRoute, cleanKey, explain, transportFor } from "./readerClient";
import { costumePrompt } from "./reading";

const SITE = "https://skeleton.example";
const KEY = "sk-or-v1-0123456789abcdef";
const PIC = "data:image/jpeg;base64,AAAA";
const answer = { parts: [{ id: "body", category: "body", label: "dress", confidence: 0.9, parent: null, copies: 1 }] };

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
const fakeFetch = (h: Handler) => vi.fn(async (url: unknown, init?: RequestInit) => h(String(url), init));
const jsonRes = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const notFound = () => new Response("<h1>404</h1>", { status: 404, headers: { "content-type": "text/html" } });
const down = () => Promise.reject(new TypeError("Failed to fetch"));

describe("reader client: which route an upload takes", () => {
  it("uses the same-origin /api/read when it says it has a key", async () => {
    const f = fakeFetch((url) => (url === `${SITE}${HOSTED_PATH}` ? jsonRes(200, { ok: true, hasKey: true }) : down()));
    expect(await chooseRoute({ origin: SITE, hostname: "skeleton.example", ownKey: KEY, fetch: f as unknown as typeof fetch })).toBe("hosted");
  });

  it("a static host (404) or a function with no key falls to the pasted key, else none", async () => {
    const pages = fakeFetch(() => notFound());
    expect(await chooseRoute({ origin: SITE, hostname: "x.github.io", ownKey: "", fetch: pages as unknown as typeof fetch })).toBe("none");
    expect(await chooseRoute({ origin: SITE, hostname: "x.github.io", ownKey: KEY, fetch: pages as unknown as typeof fetch })).toBe("own-key");
    const noKey = fakeFetch(() => jsonRes(200, { ok: true, hasKey: false }));
    expect(await chooseRoute({ origin: SITE, hostname: "x.vercel.app", ownKey: "", fetch: noKey as unknown as typeof fetch })).toBe("none");
  });

  it("never probes the local proxy from a deployed page", async () => {
    const f = fakeFetch(() => notFound());
    await chooseRoute({ origin: SITE, hostname: "x.github.io", ownKey: "", fetch: f as unknown as typeof fetch });
    expect(f.mock.calls.map((c) => String(c[0]))).toEqual([`${SITE}${HOSTED_PATH}`]);
  });

  it("on localhost, uses the local proxy when it is up with a key", async () => {
    const local = "http://localhost:5174";
    const f = fakeFetch((url) => (url === `${PROXY_URL}/status` ? jsonRes(200, { hasKey: true, source: "env" }) : notFound()));
    expect(await chooseRoute({ origin: local, hostname: "localhost", ownKey: "", fetch: f as unknown as typeof fetch })).toBe("local");
    const off = fakeFetch((url) => (url.startsWith(PROXY_URL) ? down() : notFound()));
    expect(await chooseRoute({ origin: local, hostname: "localhost", ownKey: "", fetch: off as unknown as typeof fetch })).toBe("none");
  });
});

describe("reader client: own key", () => {
  it("sends the pasted key only to openrouter.ai, and the engine's reader parses the answer", async () => {
    const f = fakeFetch(() => jsonRes(200, { choices: [{ message: { content: JSON.stringify(answer) } }] }));
    const transport = transportFor("own-key", { origin: SITE, ownKey: KEY, fetch: f as unknown as typeof fetch });
    const reading = await aiReader({ transport, prompt: costumePrompt })(PIC);
    expect(reading.parts.map((p) => p.id)).toEqual(["body"]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(String(f.mock.calls[0]![0])).toBe(OPENROUTER_URL);
    const init = f.mock.calls[0]![1] as RequestInit & { headers: Record<string, string> };
    expect(init.headers.authorization).toBe(`Bearer ${KEY}`);
    const sent = JSON.parse(String(init.body)) as { messages: { content: { text?: string; image_url?: { url: string } }[] }[] };
    expect(sent.messages[0]!.content[0]!.text).toBe(costumePrompt);
    expect(sent.messages[0]!.content[1]!.image_url!.url).toBe(PIC);
    expect(String(init.body)).not.toContain(KEY);
  });

  it("the hosted route posts to the same origin and carries no key", async () => {
    const f = fakeFetch(() => jsonRes(200, answer));
    const transport = transportFor("hosted", { origin: SITE, ownKey: KEY, fetch: f as unknown as typeof fetch });
    expect(await transport({ picture: PIC, prompt: "go" })).toEqual(answer);
    expect(String(f.mock.calls[0]![0])).toBe(`${SITE}${HOSTED_PATH}`);
    expect(JSON.stringify(f.mock.calls[0]![1])).not.toContain(KEY);
  });

  it("a refused key is explained and marked bad, so the app asks again", async () => {
    const f = fakeFetch(() => new Response("nope", { status: 401 }));
    const transport = transportFor("own-key", { origin: SITE, ownKey: KEY, fetch: f as unknown as typeof fetch });
    const err = await aiReader({ transport, prompt: "go" })(PIC).catch((e: unknown) => e);
    expect(explain(err)).toEqual({ text: "OpenRouter refused that key.", badKey: true });
    expect(explain(new Error("model service answered 402 (no credit on this key)"))?.badKey).toBe(true);
    expect(explain(new Error("something else"))).toBeNull();
  });

  it("cleanKey trims and refuses things that cannot be keys", () => {
    expect(cleanKey(`  ${KEY}\n`)).toBe(KEY);
    expect(cleanKey("")).toBeNull();
    expect(cleanKey("short")).toBeNull();
    expect(cleanKey("sk-or has spaces inside it")).toBeNull();
  });
});
