// AI reader: turns a picture into a part tree through an injected transport.
// No model SDK, no key, no environment access here. The app supplies `transport`; a server-side proxy holds any key.
import { checkTree } from "../model";
import type { Part, Shapes } from "../types";
import { assertPart } from "../types";
import { ReadError, type Reader } from "../vision";

/** What the transport receives: the picture as a data URL and the pack prompt. */
export interface ReaderRequest {
  picture: string;
  prompt: string;
}
/** Sends the request to a model (usually through a local proxy) and returns the model's JSON answer (an object or JSON text). */
export type Transport = (request: ReaderRequest) => Promise<unknown>;

export interface PromptPack {
  name: string;
  categories: Record<string, { label: string }>;
  shapes: Shapes;
}

/** The pack prompt: categories, shape priors and the output rules. */
export function buildPrompt(pack: PromptPack, instructions = ""): string {
  const cats = Object.entries(pack.categories).map(([id, c]) => {
    const s = pack.shapes[id];
    return `- ${id}: ${c.label}. Box prior (relative w x h x d): ${s ? `${s.w} x ${s.h} x ${s.d}` : "no solid"}`;
  });
  return [
    `You read one picture for the pack "${pack.name}". List the separate parts you can see and how they attach.`,
    instructions.trim(),
    "Allowed categories:",
    ...cats,
    "Answer with one JSON object and nothing else: {\"parts\":[{\"id\":string,\"category\":string,\"label\":string,\"confidence\":number 0 to 1,\"parent\":string|null,\"copies\":integer>=1}]}",
    "The parts form a tree: exactly one part has parent null (the root); every other part names the id of the part it attaches to. Ids are unique.",
    "confidence is how sure you are that the part is there and has that category. Use a low number when unsure; do not guess high.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const fail = (msg: string, cause?: unknown): never => {
  throw new ReadError("failed", `${msg}; try again or use a sample`, cause === undefined ? undefined : { cause });
};

function toJson(answer: unknown): unknown {
  if (typeof answer !== "string") return answer;
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(answer);
  try {
    return JSON.parse((fenced ? fenced[1]! : answer).trim());
  } catch (cause) {
    return fail("the model answer is not valid JSON", cause);
  }
}

/** Checks a model answer with the engine's part checks. Throws ReadError for anything that is not one tree. */
export function parseParts(answer: unknown, categories?: readonly string[]): Part[] {
  const raw = toJson(answer);
  if (!isRecord(raw) || !Array.isArray(raw.parts)) return fail("the model answer has no parts list");
  if (raw.parts.length === 0) return fail("the model found no parts");
  const parts: Part[] = raw.parts.map((p: unknown, i: number) => {
    if (!isRecord(p)) return fail(`part ${i} is not an object`);
    const id = typeof p.id === "string" ? p.id.trim() : "";
    if (id === "") return fail(`part ${i} has no id`);
    if (typeof p.category !== "string" || (categories && !categories.includes(p.category))) return fail(`part "${id}" has a category the pack does not know`);
    if (typeof p.confidence !== "number" || Number.isNaN(p.confidence)) return fail(`part "${id}" has no numeric confidence`);
    if (p.parent !== null && typeof p.parent !== "string") return fail(`part "${id}" parent is not an id or null`);
    const copies = p.copies === undefined ? 1 : p.copies;
    const part: Part = {
      id,
      category: p.category,
      label: typeof p.label === "string" && p.label.trim() !== "" ? p.label.trim() : p.category,
      confidence: Math.min(1, Math.max(0, p.confidence)),
      parent: p.parent as string | null,
      copies: copies as number,
      needsConfirm: false, // worked out by read()
    };
    try {
      assertPart(part);
    } catch (cause) {
      return fail(cause instanceof Error ? cause.message : "bad part", cause);
    }
    return part;
  });
  try {
    checkTree(parts);
  } catch (cause) {
    return fail(`the model answer is not one part tree (${cause instanceof Error ? cause.message : "bad tree"})`, cause);
  }
  return parts;
}

/**
 * A Reader that asks a model. The picture must be a data URL string. The reading carries no "replayed" label:
 * live model output is never called replayed. A transport that throws becomes a ReadError.
 */
export function aiReader(opts: { transport: Transport; prompt: string; categories?: readonly string[] }): Reader {
  return async (picture) => {
    if (typeof picture !== "string" || !picture.startsWith("data:image/")) return fail("the picture is not an image data URL");
    let answer: unknown;
    try {
      answer = await opts.transport({ picture, prompt: opts.prompt });
    } catch (cause) {
      if (cause instanceof ReadError) throw cause;
      return fail(`the reader could not be reached or refused (${cause instanceof Error ? cause.message : "error"})`, cause);
    }
    return { parts: parseParts(answer, opts.categories) };
  };
}
