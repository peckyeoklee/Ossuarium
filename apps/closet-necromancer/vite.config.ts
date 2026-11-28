import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { find } from "./server/finder";
import { readPhoto, samplePhoto, samples } from "./server/reader";

interface Req {
  url?: string;
  method?: string;
  on(event: "data", fn: (chunk: Uint8Array) => void): void;
  on(event: "end" | "error", fn: (e?: unknown) => void): void;
}
interface Res {
  statusCode: number;
  setHeader(name: string, value: string): void;
  end(body?: string | Uint8Array): void;
}

const MAX_BODY = 12 * 1024 * 1024;

function body(req: Req): Promise<string> {
  return new Promise((resolve, reject) => {
    const parts: Uint8Array[] = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) reject(new Error("photo too large"));
      else parts.push(c);
    });
    req.on("end", () => resolve(new TextDecoder().decode(concat(parts))));
    req.on("error", reject);
  });
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

const json = (res: Res, status: number, data: unknown) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
};

/** Dev-only API: the sample photos, the AI reader and the shop finder. A static build has none of them. */
function readerApi(): Plugin {
  return {
    name: "costume-reader-api",
    configureServer(server) {
      server.middlewares.use(async (rawReq: unknown, rawRes: unknown, next: () => void) => {
        const req = rawReq as Req;
        const res = rawRes as Res;
        const url = (req.url ?? "").split("?")[0]!;
        try {
          if (url === "/api/samples") return json(res, 200, samples());
          const photo = /^\/api\/samples\/([a-z0-9-]+)\.jpg$/.exec(url);
          if (photo) {
            const bytes = samplePhoto(photo[1]!);
            if (!bytes) return json(res, 404, { error: "no such sample" });
            res.setHeader("Content-Type", "image/jpeg");
            res.setHeader("Cache-Control", "max-age=3600");
            return res.end(bytes);
          }
          if (url === "/api/read" && req.method === "POST") return json(res, 200, await readPhoto(JSON.parse(await body(req))));
          if (url === "/api/find" && req.method === "POST") return json(res, 200, await find(JSON.parse(await body(req))));
        } catch (e) {
          return json(res, 500, { error: e instanceof Error ? e.message : String(e) });
        }
        next();
      });
    },
  };
}

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  plugins: [react(), readerApi()],
  server: { port: 5174 },
  preview: { port: 4174 },
  build: { outDir: "dist", emptyOutDir: true, modulePreload: { polyfill: false } },
});
