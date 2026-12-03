// Minimal types for the few node APIs the proxy uses, so the repo needs no @types/node.
// shortcut: replace with @types/node if it is ever installed.
declare module "node:http" {
  interface Req {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: "data", cb: (chunk: Uint8Array) => void): void;
    on(event: "end", cb: () => void): void;
    on(event: "error", cb: () => void): void;
  }
  interface Res {
    writeHead(status: number, headers: Record<string, string>): void;
    end(body?: string): void;
  }
  interface Server {
    listen(port: number, host: string, cb?: () => void): void;
    address(): { port: number } | string | null;
    close(cb?: () => void): void;
  }
  export function createServer(handler: (req: Req, res: Res) => void): Server;
}
declare const process: { env: Record<string, string | undefined>; argv: string[] };
