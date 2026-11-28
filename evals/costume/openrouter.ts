import { existsSync, readFileSync } from "node:fs";
import type { AiRequest, ModelCall } from "../../core/readers/ai";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

/** Reads KEY=VALUE lines from the repo's .env into process.env, without overriding what is already set. */
export function loadEnv(file = new URL("../../.env", import.meta.url)) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && process.env[m[1]!] === undefined) process.env[m[1]!] = m[2]!.replace(/^["']|["']$/g, "");
  }
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  /** In US dollars, as OpenRouter reports it. */
  cost: number | null;
}

export function openRouter(model: string, onUsage: (u: Usage) => void = () => {}): ModelCall {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set: add it to .env (see .env.example)");
  return async (req: AiRequest) => {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "costume-reader-eval" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 4000,
        usage: { include: true },
        messages: [
          { role: "system", content: req.system },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: `data:${req.image.mediaType};base64,${req.image.base64}` } },
              { type: "text", text: req.prompt },
            ],
          },
        ],
      }),
    });
    const body = (await res.json()) as {
      error?: { message?: string };
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    };
    if (!res.ok || body.error) throw new Error(`OpenRouter ${res.status}: ${body.error?.message ?? "request failed"}`);
    const text = body.choices?.[0]?.message?.content;
    if (typeof text !== "string") throw new Error("OpenRouter returned no message text");
    onUsage({ promptTokens: body.usage?.prompt_tokens ?? 0, completionTokens: body.usage?.completion_tokens ?? 0, cost: body.usage?.cost ?? null });
    return text;
  };
}
