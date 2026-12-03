// Talks to the local reader proxy (npm run reader:server). The browser never holds the key after Save:
// it goes to the proxy once and the input is cleared. Nothing here touches localStorage, cookies or the URL.
import type { Transport } from "../../../core/readers/ai";

export const PROXY_URL = "http://localhost:8787";

export type ProxyStatus = { up: false } | { up: true; hasKey: boolean; source: "memory" | "env" | null };

export async function getStatus(f: typeof fetch = fetch): Promise<ProxyStatus> {
  try {
    const r = await f(`${PROXY_URL}/status`);
    const j = (await r.json()) as { hasKey?: unknown; source?: "memory" | "env" | null };
    return { up: true, hasKey: j.hasKey === true, source: j.source ?? null };
  } catch {
    return { up: false };
  }
}

/** Sends the key once. An empty string clears it. Returns whether the server now has a key. */
export async function sendKey(key: string, f: typeof fetch = fetch): Promise<boolean> {
  const r = await f(`${PROXY_URL}/key`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key }) });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; hasKey?: boolean; error?: string };
  if (!r.ok || j.ok !== true) throw new Error(j.error ?? `the local server answered ${r.status}`);
  return j.hasKey === true;
}

/** Transport for aiReader: POST /read on the proxy. Errors carry the proxy's plain message. */
export const proxyTransport =
  (f: typeof fetch = fetch): Transport =>
  async ({ picture, prompt }) => {
    const r = await f(`${PROXY_URL}/read`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ picture, prompt }) });
    const j = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) throw new Error(j.error ?? `the local server answered ${r.status}`);
    return j;
  };

export const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("could not read the file"));
    fr.readAsDataURL(file);
  });
