import { describe, expect, it } from "vitest";

const FORBIDDEN = ["getUserMedia", "capture=", 'type="file"', "fetch(", "XMLHttpRequest", "WebSocket"];
const SELF = "/apps/paper-haunt/src/privacy.test.ts";

const sources: Record<string, string> = {
  ...import.meta.glob<string>("/packs/papercraft/**/*.{ts,tsx,js,jsx,mjs,cjs,html}", { query: "?raw", import: "default", eager: true }),
  ...import.meta.glob<string>("/apps/paper-haunt/**/*.{ts,tsx,js,jsx,mjs,cjs,html}", { query: "?raw", import: "default", eager: true }),
};

const hits = (files: Record<string, string>) =>
  Object.entries(files).flatMap(([file, text]) => FORBIDDEN.filter((word) => text.includes(word)).map((word) => `${file}: ${word}`));

describe("child privacy (Req 1.4)", () => {
  it("scans the pack's own source", () => {
    expect(Object.keys(sources)).toContain("/packs/papercraft/adapter.ts");
  });

  it("finds a camera, upload or network call when one is there", () => {
    expect(hits({ "x.tsx": 'navigator.mediaDevices.getUserMedia(); <input type="file" />' })).toEqual([
      "x.tsx: getUserMedia",
      'x.tsx: type="file"',
    ]);
  });

  it("finds none in papercraft pack or app source", () => {
    const others = Object.fromEntries(Object.entries(sources).filter(([file]) => file !== SELF));
    expect(hits(others)).toEqual([]);
  });
});
