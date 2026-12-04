import { aiReader, buildPrompt, read, type Part } from "../../../core/index";
import type { Transport } from "../../../core/readers/ai";
import pack, { readingInstructions, recorded, withBrims } from "../../../packs/costume";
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

/** Categories a reader may return: every pack category except the brim, which the pack adds itself. */
const READ_CATEGORIES = Object.fromEntries(Object.entries(pack.categories).filter(([id]) => id !== "brim"));

/** The prompt the live reader sends: the engine's prompt for this pack plus the pack's costume instructions. */
export const costumePrompt = buildPrompt({ ...pack, categories: READ_CATEGORIES }, readingInstructions);

/** Reads an uploaded picture through the injected transport (see readerClient.ts). The pack adds hat brims. */
export async function readPicture(dataUrl: string, size: { width: number; height: number }, transport: Transport): Promise<Reading> {
  const reader = aiReader({ transport, prompt: costumePrompt, categories: Object.keys(READ_CATEGORIES) });
  const r = await read(reader, dataUrl, LIVE_READ_TIMEOUT_MS);
  return { parts: withBrims(r.parts), boxes: {}, photo: { url: dataUrl, ...size, credit: "your picture" }, label: "live", source: "live reading by a vision model, just now" };
}

/** A label as a name: first letter uppercase ("black cape" → "Black cape"). */
export const asName = (label: string) => label.charAt(0).toUpperCase() + label.slice(1);

/** A reading ready to show: names capitalised, and a brim drawn where its hat is. */
export function tidy(r: Reading): Reading {
  const boxes = { ...r.boxes };
  for (const p of r.parts) {
    const hat = r.parts.find((h) => h.parent === p.id && h.category === "headwear");
    if (p.category === "brim" && hat && boxes[hat.id] && !boxes[p.id]) boxes[p.id] = boxes[hat.id]!;
  }
  return { ...r, boxes, parts: r.parts.map((p) => ({ ...p, label: asName(p.label) })) };
}

/** Sizes tried in turn until the JPEG fits the reader's cap (4 MB as a data URL). */
const SHRINK_STEPS = [
  { long: 1600, quality: 0.88 },
  { long: 1280, quality: 0.8 },
  { long: 960, quality: 0.72 },
];

/** Shrinks a picture to at most 1600 px on its long side, as a JPEG data URL under `maxChars`. Runs in the browser. */
export async function shrink(file: File, maxChars = 4 * 1024 * 1024): Promise<{ dataUrl: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    for (const step of SHRINK_STEPS) {
      const scale = Math.min(1, step.long / Math.max(img.naturalWidth, img.naturalHeight));
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", step.quality);
      if (dataUrl.length <= maxChars) return { dataUrl, width: canvas.width, height: canvas.height };
    }
    throw new Error("picture is over 4 MB even after shrinking");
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
