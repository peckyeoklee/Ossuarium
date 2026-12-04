import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { findListings } from "../../mcp/sourcing/find";
import type { Fetch } from "../../mcp/sourcing/shopify";

// Run from the repo root: npm run dev:costume (or npx vite apps/closet-necromancer).
// The app holds no key. A live reading goes through the local reader proxy (npm run reader:server, 127.0.0.1:8787).

interface Req {
  url?: string;
  method?: string;
  on(event: "data", fn: (chunk: Uint8Array) => void): void;
  on(event: "end" | "error", fn: (e?: unknown) => void): void;
}
interface Res {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
}

const body = (req: Req) =>
  new Promise<string>((resolve, reject) => {
    let text = "";
    const dec = new TextDecoder();
    req.on("data", (c) => {
      text += dec.decode(c, { stream: true });
      if (text.length > 10_000) reject(new Error("request too large"));
    });
    req.on("end", () => resolve(text));
    req.on("error", reject);
  });

/** Dev-only: POST /api/listings runs the sourcing server's find_listings (no key needed). A static build has none. */
function listingsApi(): Plugin {
  return {
    name: "costume-listings-api",
    configureServer(server) {
      server.middlewares.use(async (rawReq: unknown, rawRes: unknown, next: () => void) => {
        const req = rawReq as Req;
        const res = rawRes as Res;
        if ((req.url ?? "").split("?")[0] !== "/api/listings" || req.method !== "POST") return next();
        res.setHeader("Content-Type", "application/json");
        try {
          const { query, country } = JSON.parse(await body(req)) as { query?: unknown; country?: unknown };
          if (typeof query !== "string" || typeof country !== "string") throw new Error("send query and country");
          const result = await findListings({ query: query.slice(0, 120), unit: "piece", country, max: 5 }, { fetch: fetch as unknown as Fetch });
          res.statusCode = 200;
          res.end(JSON.stringify(result));
        } catch (e) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
        }
      });
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [react(), listingsApi()],
  server: { host: "localhost", port: 5174, fs: { allow: ["../.."] } },
  preview: { host: "localhost", port: 4174 },
});
