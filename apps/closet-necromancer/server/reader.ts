import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { buildRequest, type ImageInput } from "../../../core/readers/ai";
import pack, { readingInstructions } from "../../../packs/costume";
import { loadEnv, openRouter, type Usage } from "../../../evals/costume/openrouter";

// Server side of the photo reader for the dev server. The OpenRouter key stays here and never reaches the browser.
const PHOTOS = new URL("../../../evals/costume/photos/", import.meta.url);
const RECORDINGS = new URL("../../../evals/costume/recordings/", import.meta.url);

export interface Sample {
  id: string;
  split: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
}

export function samples(): Sample[] {
  return JSON.parse(readFileSync(new URL("sources.json", PHOTOS), "utf8")) as Sample[];
}

/** Only ids listed in sources.json are served, so a request can never reach another file. */
export function samplePhoto(id: string): Uint8Array | null {
  return samples().some((s) => s.id === id) ? readFileSync(new URL(`${id}.jpg`, PHOTOS)) : null;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);

export interface ReadResult {
  text: string;
  model: string;
  recorded: boolean;
  cost: number | null;
}

/** Reads a sample (by id, replaying the eval's recording when there is one) or an uploaded image (never stored). */
export async function readPhoto(body: { sample?: string; image?: ImageInput }): Promise<ReadResult> {
  loadEnv();
  const model = process.env.READER_MODEL ?? "anthropic/claude-sonnet-5.5";
  let image: ImageInput;
  if (body.sample) {
    const bytes = samplePhoto(body.sample);
    if (!bytes) throw new Error(`unknown sample "${body.sample}"`);
    image = { mediaType: "image/jpeg", base64: (bytes as unknown as { toString(encoding: "base64"): string }).toString("base64") };
  } else if (body.image && /^image\/(jpeg|png|webp)$/.test(body.image.mediaType) && typeof body.image.base64 === "string") {
    image = body.image;
  } else {
    throw new Error("send a sample id or an image");
  }
  const req = buildRequest(pack, readingInstructions, image);
  const key = hash(`${model}\n${req.system}\n${req.prompt}\n${hash(image.base64)}`);
  const dir = new URL(`${model.replace(/[^a-z0-9.-]+/gi, "_")}/`, RECORDINGS);
  const name = existsSync(dir) ? readdirSync(dir).find((f) => f.endsWith(`.${key}.json`)) : undefined;
  if (name) return { text: (JSON.parse(readFileSync(new URL(name, dir), "utf8")) as { text: string }).text, model, recorded: true, cost: 0 };
  let usage: Usage | null = null;
  const text = await openRouter(model, (u) => (usage = u))(req);
  return { text, model, recorded: false, cost: (usage as Usage | null)?.cost ?? null };
}
