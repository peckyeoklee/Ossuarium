import { aiReader, buildPrompt, read, type Part } from "../../../core/index";
import type { Transport } from "../../../core/readers/ai";
import pack, { readingInstructions, recorded } from "../../../packs/costume";
import { samplePhotos, witchBoxes, type SamplePhoto } from "./samples";

/** A part's place in the picture, as fractions of its width and height from the top-left corner. */
export interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Photo {
  url: string;
  width: number;
  height: number;
  credit?: string;
}

/** What the Read step gave the app: parts (with needsConfirm worked out by the engine) and where they came from. */
export interface Reading {
  parts: Part[];
  /** Part boxes for the overlay, when the reading has them (samples only; the live reader returns none). */
  boxes: Record<string, Region>;
  /** none = the drawn lantern witch. */
  photo?: Photo;
  /** "replayed" for a recorded or hand-labelled reading; "live" for a model reading made just now. */
  label: "replayed" | "live";
  /** Where the reading came from, said on screen. */
  source: string;
}

/** A model call can take longer than the engine's default 15 s; the proxy gives up at 30 s. */
export const LIVE_READ_TIMEOUT_MS = 40_000;

const day = (iso: string) => iso.slice(0, 10);

export async function readSample(s: SamplePhoto): Promise<Reading> {
  const r = await read(pack.reader, s.id);
  const rec = recorded.find((x) => x.id === s.id);
  return {
    parts: r.parts,
    boxes: s.boxes,
    photo: { url: s.url, width: s.width, height: s.height, credit: s.credit },
    label: "replayed",
    source: rec ? `replayed: recorded reading by ${rec.model}, ${day(rec.recordedAt)}` : "replayed",
  };
}

export async function readWitch(): Promise<Reading> {
  const r = await read(pack.reader, "lantern-witch");
  return { parts: r.parts, boxes: witchBoxes, label: "replayed", source: "replayed: drawn witch, parts labelled by hand (seeded)" };
}

export const findSample = (id: string) => samplePhotos.find((s) => s.id === id);

/** The prompt the live reader sends: the engine's prompt for this pack plus the pack's costume instructions. */
export const costumePrompt = buildPrompt(pack, readingInstructions);

/** Reads an uploaded picture through the injected transport (the local reader proxy). */
export async function readPicture(dataUrl: string, size: { width: number; height: number }, transport: Transport): Promise<Reading> {
  const reader = aiReader({ transport, prompt: costumePrompt, categories: Object.keys(pack.categories) });
  const r = await read(reader, dataUrl, LIVE_READ_TIMEOUT_MS);
  return { parts: r.parts, boxes: {}, photo: { url: dataUrl, ...size, credit: "your picture" }, label: "live", source: "live reading by a vision model, just now" };
}

/** Shrinks a picture to at most 1600 px on its long side, as a JPEG data URL. Runs in the browser. */
export async function shrink(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.88), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Removes a part the reader got wrong; its children move up to its parent. The root stays. */
export function removePart(r: Reading, id: string): Reading {
  const gone = r.parts.find((p) => p.id === id);
  if (!gone || gone.parent === null) return r;
  const parts = r.parts.filter((p) => p.id !== id).map((p) => (p.parent === id ? { ...p, parent: gone.parent } : p));
  return { ...r, parts };
}
