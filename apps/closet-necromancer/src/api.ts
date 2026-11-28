import { parseReading } from "../../../core/readers/ai";
import pack, { attrsFromReading } from "../../../packs/costume";
import type { Reading } from "./solve";
import type { Photo } from "./Witch";

export interface Sample {
  id: string;
  split: string;
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
}

export const sampleUrl = (id: string) => `/api/samples/${id}.jpg`;

export async function fetchSamples(): Promise<Sample[]> {
  const res = await fetch("/api/samples");
  if (!res.ok) throw new Error("the sample photos need the dev server (npm run dev:costume)");
  return res.json();
}

async function ask(body: unknown): Promise<{ text: string; model: string; recorded: boolean; cost: number | null }> {
  const res = await fetch("/api/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: `the reader answered ${res.status}` }));
  if (!res.ok || "error" in data) throw new Error(data.error ?? "the reader failed");
  return data;
}

const sizeOfImage = (url: string) =>
  new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("could not open that picture"));
    img.src = url;
  });

function toReading(text: string, photo: Photo, source: string): Reading {
  const { dissection, dropped } = parseReading(pack, text, attrsFromReading);
  return { frame: dissection.frame, parts: dissection.parts, confirmed: new Set(), seeded: false, photo, dropped, source };
}

const how = (r: { model: string; recorded: boolean; cost: number | null }) =>
  `${r.model}${r.recorded ? ", recorded reading" : r.cost !== null ? `, $${r.cost.toFixed(4)}` : ""}`;

export async function readSample(s: Sample): Promise<Reading> {
  const url = sampleUrl(s.id);
  const [r, size] = await Promise.all([ask({ sample: s.id }), sizeOfImage(url)]);
  return toReading(r.text, { url, ...size, credit: `${s.author}, ${s.licence}` }, how(r));
}

/** Shrinks the picture to at most 1600 px on its long side before sending it. */
async function shrink(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const { width, height } = await sizeOfImage(url);
    const scale = Math.min(1, 1600 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const img = new Image();
    img.src = url;
    await img.decode();
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.88), width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readUpload(file: File): Promise<Reading> {
  if (!file.type.startsWith("image/")) throw new Error("pick a picture file");
  const { dataUrl, width, height } = await shrink(file);
  const r = await ask({ image: { mediaType: "image/jpeg", base64: dataUrl.split(",")[1] } });
  return toReading(r.text, { url: dataUrl, width, height, credit: "your picture" }, how(r));
}

export interface FoundResult {
  matches: {
    title: string;
    store: string;
    url: string;
    imageUrl: string | null;
    amount: number;
    currency: string;
    score: number | null;
    why: string | null;
  }[];
  source: string;
  capturedAt: string;
  ranking: "checked" | "catalog";
  note: string | null;
  cost: number | null;
}

/** Cuts one part out of the photo as a JPEG, at most 512 px, padded a little so the item is not clipped. */
export async function cropPart(photo: Photo, region: { x: number; y: number; w: number; h: number }): Promise<{ contentType: string; base64: string }> {
  const img = new Image();
  img.src = photo.url;
  await img.decode();
  const sx = img.naturalWidth / photo.width;
  const sy = img.naturalHeight / photo.height;
  const pad = 0.08;
  const x = Math.max(0, (region.x - region.w * pad) * photo.width);
  const y = Math.max(0, (region.y - region.h * pad) * photo.height);
  const w = Math.min(photo.width - x, region.w * (1 + 2 * pad) * photo.width);
  const h = Math.min(photo.height - y, region.h * (1 + 2 * pad) * photo.height);
  const scale = Math.min(1, 512 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  canvas.getContext("2d")!.drawImage(img, x * sx, y * sy, w * sx, h * sy, 0, 0, canvas.width, canvas.height);
  return { contentType: "image/jpeg", base64: canvas.toDataURL("image/jpeg", 0.9).split(",")[1]! };
}

/** Live shop listings that look like a part. The visual check runs on the server. */
export async function findOnline(label: string, country: string, crop?: { contentType: string; base64: string }): Promise<FoundResult> {
  const res = await fetch("/api/find", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label, country, crop }) });
  const data = await res.json().catch(() => ({ error: `the finder answered ${res.status}` }));
  if (!res.ok || "error" in data) throw new Error(data.error ?? "the finder failed");
  return data;
}
