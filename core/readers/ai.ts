import type { AnyPack } from "../pack";
import type { Claim, DissectedPart, Dissection } from "../types";
import { VisionError, type VisionAdapter } from "../vision";

/** An image the app rendered or the user chose. The engine never opens files or cameras (reconstruct-core 2.2). */
export interface ImageInput {
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  base64: string;
}

export interface AiRequest {
  system: string;
  prompt: string;
  image: ImageInput;
  /** JSON Schema for the answer, derived from the pack so the model cannot answer outside its vocabulary. */
  schema: Record<string, unknown>;
}

/** The model call, supplied by the app. The engine holds no SDK and no key (engine-core 11.2). */
export type ModelCall = (request: AiRequest) => Promise<string>;

export type Vocabulary = Pick<AnyPack, "id" | "name" | "taxonomy" | "views" | "sides">;

export function readingSchema(pack: Vocabulary): Record<string, unknown> {
  const unit = { type: "number", minimum: 0, maximum: 1 };
  return {
    type: "object",
    additionalProperties: false,
    required: ["view", "viewConfidence", "parts"],
    properties: {
      view: { enum: [...pack.views] },
      viewConfidence: unit,
      parts: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["id", "category", "label", "confidence", "parent", "side", "copies", "box"],
          properties: {
            id: { type: "string", description: "short kebab-case id, unique in this answer" },
            category: { enum: pack.taxonomy.map((c) => c.id) },
            label: { type: "string", description: "a few plain words naming the item" },
            confidence: unit,
            parent: { type: ["string", "null"], description: "id of the part it attaches to; null for the one root" },
            side: { enum: [...pack.sides] },
            copies: { type: "integer", minimum: 1 },
            box: {
              type: "object",
              additionalProperties: false,
              required: ["x", "y", "w", "h"],
              properties: { x: unit, y: unit, w: unit, h: unit },
              description: "bounding box as fractions of the image, from its top-left corner",
            },
          },
        },
      },
    },
  };
}

export function buildRequest(pack: Vocabulary, instructions: string, image: ImageInput): AiRequest {
  const categories = pack.taxonomy.map((c) => `- ${c.id}: ${c.label}. ${c.hints.join("; ")}`).join("\n");
  const schema = readingSchema(pack);
  const system = [
    `You read pictures for "${pack.name}". You list the separate parts of the thing shown and how they attach to each other.`,
    "Answer with one JSON object that matches the schema, and nothing else: no prose, no code fence.",
  ].join("\n");
  const prompt = [
    instructions.trim(),
    "",
    "Categories:",
    categories,
    "",
    `Views: ${pack.views.join(", ")}. Sides: ${pack.sides.join(", ")}.`,
    "",
    "Schema:",
    JSON.stringify(schema),
  ].join("\n");
  return { system, prompt, image, schema };
}

export interface Parsed<A> {
  dissection: Dissection<A>;
  /** What was dropped or repaired at the boundary, with the reason (engine-core 11.1). */
  dropped: string[];
}

const clamp01 = (n: unknown) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const seen = <V>(value: V, confidence: number): Claim<V> => ({ value, told: "seen", confidence });
/** Repairs the reader did not claim are asked about: below the confirm threshold. */
const REPAIRED = 0.4;

function jsonFrom(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = (fenced ? fenced[1]! : text).trim();
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) throw new VisionError("failed", "the reading has no JSON object");
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (cause) {
    throw new VisionError("failed", "the reading is not valid JSON", { cause });
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Parses a model's answer into a `Dissection`. Unknown categories and sides are dropped with a reason; parents that
 * do not exist, extra roots and cycles are repaired onto the root at low confidence, so the result is always one tree
 * and every repair is asked about. A malformed answer throws: it is a failed reader, never an empty picture (2.3).
 */
export function parseReading<A>(pack: Vocabulary, text: string, toAttrs: (p: { category: string; label: string }) => A): Parsed<A> {
  const raw = jsonFrom(text);
  if (!isRecord(raw) || !Array.isArray(raw.parts)) throw new VisionError("failed", "the reading has no parts list");
  const dropped: string[] = [];
  const categories = new Set(pack.taxonomy.map((c) => c.id));

  const view = typeof raw.view === "string" && pack.views.includes(raw.view) ? raw.view : null;
  if (view === null) dropped.push(`view "${String(raw.view)}" is not one of ${pack.views.join(", ")}; assumed ${pack.views[0]}`);
  const frame = { view: view ? seen(view, clamp01(raw.viewConfidence)) : seen(pack.views[0]!, REPAIRED) };

  const used = new Set<string>();
  const parts: (DissectedPart<A> & { rawParent: unknown })[] = [];
  raw.parts.forEach((p, i) => {
    if (!isRecord(p)) return void dropped.push(`part ${i} is not an object`);
    const category = String(p.category);
    if (!categories.has(category)) return void dropped.push(`part ${i} ("${String(p.label)}"): category "${category}" is not in ${pack.id}`);
    let id = String(p.id ?? `part-${i}`).trim() || `part-${i}`;
    if (used.has(id)) {
      dropped.push(`part ${i}: id "${id}" repeats; renamed`);
      id = `${id}-${i}`;
    }
    used.add(id);
    const label = String(p.label ?? category).trim() || category;
    const sideOk = typeof p.side === "string" && pack.sides.includes(p.side);
    if (!sideOk) dropped.push(`${id}: side "${String(p.side)}" is not one of ${pack.sides.join(", ")}`);
    const box = isRecord(p.box) ? p.box : {};
    const x = clamp01(box.x);
    const y = clamp01(box.y);
    const confidence = clamp01(p.confidence);
    const copies = Number.isInteger(p.copies) && (p.copies as number) >= 1 ? (p.copies as number) : 1;
    parts.push({
      id,
      category,
      label,
      confidence,
      attrs: toAttrs({ category, label }),
      rawParent: p.parent,
      place: {
        region: { x, y, w: Math.min(clamp01(box.w), 1 - x), h: Math.min(clamp01(box.h), 1 - y), turn: 0 },
        parent: seen<string | null>(null, confidence),
        side: sideOk ? seen(p.side as string, confidence) : seen(pack.sides[0]!, REPAIRED),
        layer: 0,
        copies: seen({ n: copies, mirror: false }, confidence),
        twin: null,
      },
    });
  });
  if (parts.length === 0) throw new VisionError("failed", "the reading names no part this pack knows");

  const ids = new Set(parts.map((p) => p.id));
  const claimsRoot = parts.filter((p) => p.rawParent === null || p.rawParent === undefined || !ids.has(String(p.rawParent)));
  const root = [...claimsRoot].sort((a, b) => b.confidence - a.confidence)[0] ?? parts[0]!;
  const reparent = (p: (typeof parts)[number], why: string) => {
    p.place.parent = seen(root.id, REPAIRED);
    dropped.push(`${p.id}: ${why}; attached to ${root.id}`);
  };
  for (const p of parts) {
    if (p === root) continue;
    const want = p.rawParent;
    if (typeof want === "string" && ids.has(want) && want !== p.id) p.place.parent = seen(want, p.confidence);
    else reparent(p, want === null || want === undefined ? "a second root" : `parent "${String(want)}" is not a part`);
  }
  const byId = new Map(parts.map((p) => [p.id, p]));
  for (const p of parts) {
    const chain = new Set<string>();
    for (let at: string | null = p.id; at !== null; at = byId.get(at)!.place.parent.value) {
      if (chain.has(at)) {
        reparent(byId.get(at)!, "its parents loop back to it");
        break;
      }
      chain.add(at);
    }
  }
  return { dissection: { frame, parts: parts.map(({ rawParent: _, ...p }) => p) }, dropped };
}

export interface AiReaderOptions<A> {
  pack: Vocabulary;
  instructions: string;
  call: ModelCall;
  toAttrs: (p: { category: string; label: string }) => A;
  id?: string;
}

/** The engine's generic AI reader (engine-core 11.1). Wrap it in `withTimeout` to bound the call. */
export function aiReader<A>(o: AiReaderOptions<A>): VisionAdapter<ImageInput, A> & { last: () => string[] } {
  let dropped: string[] = [];
  return {
    id: o.id ?? `ai:${o.pack.id}`,
    last: () => dropped,
    async dissect(image) {
      const text = await o.call(buildRequest(o.pack, o.instructions, image));
      const parsed = parseReading(o.pack, text, o.toAttrs);
      dropped = parsed.dropped;
      return parsed.dissection;
    },
  };
}
