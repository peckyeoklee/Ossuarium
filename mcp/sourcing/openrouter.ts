import type { VisionCall } from "./find";

/** The visual check through OpenRouter. The key stays on the server. */
export function openRouterVision(model: string, key: string): VisionCall {
  return async ({ system, prompt, images }) => {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "costume-match-check" },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 800,
        usage: { include: true },
        messages: [
          { role: "system", content: system },
          { role: "user", content: [...images.map((url) => ({ type: "image_url", image_url: { url } })), { type: "text", text: prompt }] },
        ],
      }),
    });
    const body = (await res.json()) as { error?: { message?: string }; choices?: { message?: { content?: string } }[]; usage?: { cost?: number } };
    if (!res.ok || body.error) throw new Error(`OpenRouter ${res.status}: ${body.error?.message ?? "request failed"}`);
    const text = body.choices?.[0]?.message?.content;
    if (typeof text !== "string") throw new Error("OpenRouter returned no text");
    return { text, cost: body.usage?.cost ?? null };
  };
}
