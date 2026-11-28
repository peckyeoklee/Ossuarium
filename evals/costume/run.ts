import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildRequest, parseReading, type AiRequest } from "../../core/readers/ai";
import type { Dissection } from "../../core/types";
import pack, { attrsFromReading, readingInstructions } from "../../packs/costume";
import { cases } from "./cases";
import { loadEnv, openRouter, type Usage } from "./openrouter";
import { FIELDS, headline, rate, scoreCase, total, type CaseScore } from "./score";

// Usage: npm run eval:costume -- [--split dev|blind|all] [--only <case id>] [--model <openrouter id>] [--replay] [--note "what changed"] [--blind-ok]
const HERE = new URL("./", import.meta.url);
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? undefined : args[i + 1];
};

loadEnv();
const split = opt("split") ?? "dev";
const model = opt("model") ?? process.env.READER_MODEL ?? "anthropic/claude-sonnet-5.5";
const replay = flag("replay");
const note = opt("note") ?? "";
if (split !== "dev" && !flag("blind-ok")) {
  throw new Error("The blind set is for the final check only (closet-necromancer task 8). Pass --blind-ok to run it.");
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
const promptKey = hash(JSON.stringify(buildRequest(pack, readingInstructions, { mediaType: "image/jpeg", base64: "" })));
const slug = model.replace(/[^a-z0-9.-]+/gi, "_");
const RECORDINGS = new URL(`recordings/${slug}/`, HERE);
const OUT = new URL("out/", HERE);
mkdirSync(RECORDINGS, { recursive: true });
mkdirSync(OUT, { recursive: true });

const usage: Usage[] = [];
const call = replay ? null : openRouter(model, (u) => usage.push(u));

class MissingRecording extends Error {}

async function reading(id: string, req: AiRequest): Promise<{ text: string; recorded: boolean }> {
  const key = hash(`${model}\n${req.system}\n${req.prompt}\n${hash(req.image.base64)}`);
  const file = new URL(`${id}.${key}.json`, RECORDINGS);
  if (existsSync(file)) return { text: (JSON.parse(readFileSync(file, "utf8")) as { text: string }).text, recorded: true };
  if (!call) throw new MissingRecording(`no recording for ${id} with prompt ${promptKey} and ${model}; run without --replay`);
  const text = await call(req);
  writeFileSync(file, `${JSON.stringify({ model, case: id, promptKey, at: new Date().toISOString(), usage: usage.at(-1), text }, null, 1)}\n`);
  return { text, recorded: false };
}

const EMPTY: Dissection<unknown> = { frame: { view: { value: "?", told: "seen", confidence: 0 } }, parts: [] };
const only = opt("only");
const chosen = cases.filter((c) => (split === "all" || c.split === split) && (!only || c.id === only));
const results: { score: CaseScore; dropped: string[]; recorded: boolean; failed: string | null }[] = [];

async function one(c: (typeof chosen)[number]) {
  const image = { mediaType: "image/jpeg" as const, base64: readFileSync(new URL(`photos/${c.id}.jpg`, HERE)).toString("base64") };
  const req = buildRequest(pack, readingInstructions, image);
  let recorded = false;
  try {
    const r = await reading(c.id, req);
    recorded = r.recorded;
    const { dissection, dropped } = parseReading(pack, r.text, attrsFromReading);
    writeFileSync(new URL(`${c.id}.json`, OUT), `${JSON.stringify({ dropped, dissection }, null, 1)}\n`);
    return { score: scoreCase(c, dissection), dropped, recorded, failed: null };
  } catch (e) {
    if (e instanceof MissingRecording) throw e;
    const failed = e instanceof Error ? `${e.message}${e.cause instanceof Error ? `: ${e.cause.message}` : ""}` : String(e);
    return { score: { ...scoreCase(c, EMPTY), problems: [`reader failed: ${failed}`] }, dropped: [], recorded, failed };
  }
}

const queue = [...chosen];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const r = await one(c);
      results.push(r);
      console.log(`${c.id}: ${r.failed ? `FAILED ${r.failed}` : `${r.score.problems.length} problems`}${r.recorded ? " (recorded)" : ""}`);
    }
  }),
);
results.sort((a, b) => chosen.findIndex((c) => c.id === a.score.id) - chosen.findIndex((c) => c.id === b.score.id));

const all = total(results.map((r) => r.score));
const pct = (n: number) => `${Math.round(n * 100)}%`;
const head = headline(all);
const cost = usage.reduce((s, u) => s + (u.cost ?? 0), 0);
const fresh = results.filter((r) => !r.recorded).length;

const report = [
  `# Costume reader eval: ${split}`,
  "",
  `Model \`${model}\` · prompt \`${promptKey}\` · ${chosen.length} photos · ${fresh} new readings · cost $${cost.toFixed(4)}`,
  "",
  `**Headline ${pct(head)}** (mean of view, part F1, root, parent, side, copies)`,
  "",
  "| field | score |",
  "| --- | --- |",
  ...FIELDS.map((f) => `| ${f} | ${pct(rate(all[f]))} (${all[f].ok}/${all[f].of}) |`),
  "",
  "## Per photo",
  ...results.flatMap(({ score: s, dropped }) => [
    "",
    `### ${s.id}`,
    `recall ${s.recall.ok}/${s.recall.of} · precision ${s.precision.ok}/${s.precision.of} · parent ${s.parent.ok}/${s.parent.of} · side ${s.side.ok}/${s.side.of}`,
    ...s.problems.map((p) => `- ${p}`),
    ...dropped.map((d) => `- dropped at the boundary: ${d}`),
  ]),
].join("\n");
writeFileSync(new URL(`report-${split}.md`, OUT), `${report}\n`);

const HISTORY = new URL("HISTORY.md", HERE);
if (!existsSync(HISTORY)) {
  writeFileSync(HISTORY, `# Costume reader eval history\n\nOne row per run. The prompt key changes whenever the reading instructions or the schema change.\n\n| when | split | model | prompt | headline | ${FIELDS.join(" | ")} | new | cost | note |\n| --- | --- | --- | --- | --- | ${FIELDS.map(() => "---").join(" | ")} | --- | --- | --- |\n`);
}
appendFileSync(
  HISTORY,
  `| ${new Date().toISOString().slice(0, 16).replace("T", " ")} | ${split} | ${model} | ${promptKey} | ${pct(head)} | ${FIELDS.map((f) => pct(rate(all[f]))).join(" | ")} | ${fresh} | $${cost.toFixed(4)} | ${note.replace(/\|/g, "/")} |\n`,
);
console.log(`\n${split}: headline ${pct(head)} · ${FIELDS.map((f) => `${f} ${pct(rate(all[f]))}`).join(" · ")} · ${fresh} new · $${cost.toFixed(4)}`);
console.log(`report: evals/costume/out/report-${split}.md`);
