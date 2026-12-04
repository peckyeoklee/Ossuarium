// Step-by-step demo of the Skeleton Key engine on the example pack. Each step prints a box:
// what the input should be, the real input, what the output should be, the real output.
import { assemble, confirm, decideParts, enumerate, formatDollars, instruct, model, verdict, read, type Option, type Part, type PartResult, type Plan, type Price, type Settings, type Skill } from "../core/index";
import type { Pack } from "../core/index";
import pack, { prices } from "../packs/example";

// No @types/node in this repo; the demo only reads argv.
declare const process: { argv: string[] };

const STEPS = ["read", "confirm", "model", "enumerate", "decide", "assemble", "instruct", "verdict"] as const;
type Step = (typeof STEPS)[number];

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const num = (name: string): number | undefined => {
  const v = flag(name);
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error(`--${name} needs a whole number, got "${v}"`);
  return n;
};

const priceOf = (key: string): Price | null => prices[key] ?? null;
const dollars = (p: Price | undefined) => (p ? `${formatDollars(p.cents)} ${p.currency} [${p.kind}] ${p.source}, ${p.capturedAt}` : "no price found");
const WIDTH = 100;

function wrap(line: string): string[] {
  const max = WIDTH - 3;
  const out: string[] = [];
  let rest = line;
  while (rest.length > max) {
    const cut = rest.lastIndexOf(" ", max);
    const at = cut > max / 2 ? cut : max;
    out.push(rest.slice(0, at));
    rest = `  ${rest.slice(at).trimStart()}`;
  }
  return [...out, rest];
}

function box(title: string, sections: [string, string[]][]): void {
  const bar = "═".repeat(WIDTH);
  console.log(`\n╔${bar}╗\n║ ${title.padEnd(WIDTH - 1)}║\n╠${bar}╣`);
  sections.forEach(([head, lines], i) => {
    console.log(`║ ${head.padEnd(WIDTH - 1)}║`);
    for (const l of lines.flatMap(wrap)) console.log(`║   ${l.padEnd(WIDTH - 3)}║`);
    if (i < sections.length - 1) console.log(`╟${"─".repeat(WIDTH)}╢`);
  });
  console.log(`╚${bar}╝`);
}

const partLine = (p: Part) => `${p.id.padEnd(6)} ${p.label.padEnd(16)} conf ${p.confidence.toFixed(2)}  copies ${p.copies}  parent ${p.parent ?? "(root)"}${p.needsConfirm ? "  ? needs confirm" : ""}`;
const optLine = (o: Option) => `${o.id.padEnd(12)} ${o.kind.padEnd(8)} skill ${o.skill}  ${o.cost === null ? "no price found" : formatDollars(o.cost)}${o.price ? `  [${o.price.kind}, ${o.price.capturedAt}]` : ""}${o.materials ? `  materials ${o.materials.map((m) => `${m.material} ${m.qty.toPrecision(3)} m2`).join(",")}` : ""}`;

function describe(r: PartResult, parts: Part[]): string[] {
  const id = `${r.partId.padEnd(6)}`;
  const out: string[] = [];
  if (r.status === "chosen") out.push(`${id} CHOSEN   ${optLine(r.option)}${r.coveredBy ? ` (covered by ${r.coveredBy})` : ""}`);
  else if (r.status === "needsConfirm") out.push(`${id} HELD     needs confirm, left out of totals`);
  else if (r.status === "blocked") out.push(`${id} BLOCKED  needs skill ${r.lowestSkillNeeded}`);
  else if (r.status === "unpriced") out.push(`${id} UNPRICED no price found`);
  else out.push(`${id} NOT FREE would cost ${formatDollars(r.gapCents)}`);
  if (r.status !== "needsConfirm") for (const e of r.excluded) out.push(`       excluded ${e.option.id}: ${e.reason}`);
  void parts;
  return out;
}

function planLines(plan: Plan): string[] {
  const out = plan.shopping.map((l) => `${l.label.padEnd(44)} x${l.qty}  ${formatDollars(l.cents)}  [${l.price.kind}] for ${l.partIds.join(",")}`);
  out.push(`TOTAL ${formatDollars(plan.totalCents)}   unpriced ${plan.unpriced}   sharedSavings ${formatDollars(plan.sharedSavings)}`);
  if (plan.overage !== undefined) out.push(`overage ${formatDollars(plan.overage)}, biggest first: ${plan.ranked?.join(", ")}`);
  if (plan.gap !== undefined) out.push(`gap to a free plan ${formatDollars(plan.gap)}`);
  out.push(`links: ${plan.links.length ? plan.links.map((l) => l.label).join(" | ") : "none"}`);
  return out;
}

async function run(settings: Settings, only?: Step): Promise<void> {
  const show = (s: Step) => !only || only === s;
  const settingsText = `skill ${settings.skill}, heightMm ${settings.heightMm}, budget ${settings.budget ?? "unbounded"}, maxMakes ${settings.maxMakes ?? "unlimited"}`;
  const picture = "birdhouse-full";

  // 1 Read
  const reading = await read(pack.reader, picture);
  if (show("read"))
    box("STEP 1 of 8: READ", [
      ["INPUT SHOULD BE", ["a picture (any value) and an injected Reader: (picture) => Promise<{ parts: Part[]; label?: 'replayed' }>", "The reader turns the picture into parts, each with a confidence from 0 to 1."]],
      ["ACTUAL INPUT", [`picture: "${picture}"`, `reader: pack fixture reader (no model call; output is labelled "replayed")`]],
      ["OUTPUT SHOULD BE", ["Reading { parts: Part[]; label }. Each part has id, category, label, confidence, parent, copies, needsConfirm.", "needsConfirm is true when confidence is strictly below 0.6."]],
      ["ACTUAL OUTPUT", [`label: ${reading.label ?? "none"}`, ...reading.parts.map(partLine)]],
    ]);

  // 2 Confirm
  const held = confirm(reading.parts);
  const confirmedIds = held.filter((p) => p.needsConfirm).map((p) => p.id);
  const after = confirm(reading.parts, confirmedIds);
  if (show("confirm"))
    box("STEP 2 of 8: CONFIRM", [
      ["INPUT SHOULD BE", ["parts: Part[] and the ids the user confirmed: confirm(parts, confirmedIds)", "A part below 0.6 stays out of totals until the user confirms it. Exactly 0.6 passes."]],
      ["ACTUAL INPUT", [...reading.parts.map(partLine), `user confirms: ${confirmedIds.length ? confirmedIds.join(", ") : "(nothing to confirm)"}`]],
      ["OUTPUT SHOULD BE", ["Part[] with needsConfirm set. Before confirming, held parts are flagged. After, none."]],
      ["ACTUAL OUTPUT BEFORE CONFIRMING", held.map(partLine)],
      ["ACTUAL OUTPUT AFTER CONFIRMING", after.map(partLine)],
    ]);

  // Later steps use confirmed parts, so the whole tree shows up.
  const parts = after;
  const m = model(pack, parts, settings);

  // 3 Model
  if (show("model"))
    box("STEP 3 of 8: MODEL", [
      ["INPUT SHOULD BE", ["pack, parts: Part[], settings { heightMm }: model(pack, parts, settings)", "A low-poly box model built from the part tree and the pack's shape priors."]],
      ["ACTUAL INPUT", [`${parts.length} parts, ${settingsText}`]],
      ["OUTPUT SHOULD BE", ["Model { solids: { partId, copy, center[x,y,z] mm, size[w,h,d] mm, kind?, axis?, outline? }[]; heightMm; mmPerUnit } or 'model unavailable'."]],
      m === "model unavailable"
        ? ["ACTUAL OUTPUT", ["model unavailable"]]
        : ["ACTUAL OUTPUT", [`heightMm ${m.heightMm}, mmPerUnit ${m.mmPerUnit.toFixed(3)}`, ...m.solids.map((s) => `${s.partId.padEnd(6)} copy ${s.copy}  ${(s.kind ?? "box").padEnd(8)} center [${s.center.map((n) => n.toFixed(1)).join(", ")}] mm  size [${s.size.map((n) => n.toFixed(1)).join(", ")}] mm`)]],
    ]);

  // 4 Enumerate
  const options = new Map<string, Option[]>();
  for (const p of parts) options.set(p.id, enumerate(pack, p, parts, m, settings, priceOf));
  if (show("enumerate"))
    box("STEP 4 of 8: ENUMERATE", [
      ["INPUT SHOULD BE", ["per part: enumerate(pack, part, parts, model, settings, price)", "The pack's options(part, ctx) lists ways to get the part. Prices come in through ctx.price; the pack never fetches."]],
      ["ACTUAL INPUT", [`${parts.length} parts; price function reads the pack's seeded catalogue (${Object.keys(prices).length} entries; eye-screw has none)`, ...Object.entries(prices).map(([k, p]) => `${k.padEnd(11)} ${dollars(p)}`)]],
      ["OUTPUT SHOULD BE", ["Option[] per part: { id, kind purchase|recipe|free, tier, skill 1-5, cost cents|null, price?, materials? }."]],
      ["ACTUAL OUTPUT", parts.flatMap((p) => [`${p.id} (${p.label}):`, ...(options.get(p.id) ?? []).map((o) => `  ${optLine(o)}`)])],
    ]);

  // 5 Decide
  const results = decideParts(pack, parts, options, settings);
  if (show("decide"))
    box("STEP 5 of 8: DECIDE", [
      ["INPUT SHOULD BE", ["decideParts(pack, parts, options, settings). Per part: the best objective (lowest cents) within the user's skill.", "Ties go to the lower skill, then the lower option id. maxMakes caps recipes."]],
      ["ACTUAL INPUT", [settingsText, `options for ${parts.length} parts from step 4`]],
      ["OUTPUT SHOULD BE", ["PartResult[]: chosen (with excluded options and reasons), blocked, unpriced, notFree or needsConfirm."]],
      ["ACTUAL OUTPUT", results.flatMap((r) => describe(r, parts))],
    ]);

  // 6 Assemble
  const assembled = assemble({ parts, results, settings, pack, price: priceOf, model: m, readerLabel: "replayed" });
  if (show("assemble"))
    box("STEP 6 of 8: ASSEMBLE", [
      ["INPUT SHOULD BE", ["assemble({ parts, results, settings, pack, price, model })", "Builds the shopping list. A material shared by several recipes is bought once, by whole packs."]],
      ["ACTUAL INPUT", [`${results.filter((r) => r.status === "chosen").length} chosen parts, ${results.filter((r) => r.status !== "chosen").length} not chosen`]],
      ["OUTPUT SHOULD BE", ["Plan without verdict: shopping ShoppingLine[], totalCents, unpriced, sharedSavings, links, overage?, gap?."]],
      ["ACTUAL OUTPUT", planLines({ ...assembled, manual: { title: "", inTheBox: [], materials: [], steps: [] }, verdict: "" })],
    ]);

  // 7 Instruct
  const base = { ...assembled, manual: instruct({ parts, results, model: m, pack, shopping: assembled.shopping }) };
  if (show("instruct"))
    box("STEP 7 of 8: INSTRUCT", [
      ["INPUT SHOULD BE", ["instruct({ parts, results, model, pack, shopping }). Root first, then depth first; siblings by the pack's category order, then id."]],
      ["ACTUAL INPUT", [`${parts.filter((p) => !p.needsConfirm).length} included parts, model ${m === "model unavailable" ? "unavailable" : "built"}`]],
      ["OUTPUT SHOULD BE", ["Manual { title, inTheBox BoxLine[] (one per included part), materials (the shopping list), steps ManualStep[] }."]],
      ["ACTUAL OUTPUT", [
        `title: ${base.manual.title}`,
        ...base.manual.inTheBox.map((l) => `in the box: ${l.label} x${l.copies} ${l.how.toUpperCase()} ${l.cents === null ? "no price found" : formatDollars(l.cents)}${l.note ? ` (${l.note})` : ""}`),
        ...base.manual.steps.map((st) => `step ${st.n}: ${st.title} [${st.partIds.join(",")}] explode [${st.scene.explode.join(", ")}] mm, ${st.scene.solids.length} solids`),
      ]],
    ]);

  // 8 Verdict
  const line = verdict(pack, base, parts.length === 0);
  if (show("verdict"))
    box("STEP 8 of 8: VERDICT", [
      ["INPUT SHOULD BE", ["verdict(pack, plan, empty). The pack turns the plan into one line."]],
      ["ACTUAL INPUT", [`total ${formatDollars(base.totalCents)}, unpriced ${base.unpriced}, sharedSavings ${formatDollars(base.sharedSavings)}`]],
      ["OUTPUT SHOULD BE", ["A single string."]],
      ["ACTUAL OUTPUT", [line, `reader: ${base.readerLabel ?? "n/a"}; prices: seeded`]],
    ]);
}

async function rules(): Promise<void> {
  // Demo variants only remove data (a seeded price, a purchase option). No price is invented.
  const roofOnlyMade: Pack = { ...pack, options: (p, c) => (p.category === "roof" ? pack.options(p, c).filter((o) => o.kind === "recipe") : pack.options(p, c)) };
  const noHookPrice = (key: string): Price | null => (key === "cup-hook" ? null : priceOf(key));
  const scenarios: { name: string; note: string; settings: Settings; pk: Pack; price: (k: string) => Price | null }[] = [
    { name: "A. Skill-blocked part", note: "Demo variant: the roof is sold only as a make-it recipe (needs skill 4). Skill is 3, so the roof is blocked.", settings: { skill: 3, heightMm: 200 }, pk: roofOnlyMade, price: priceOf },
    { name: "B. Unpriced part", note: "Demo variant: the seeded price of cup-hook is left out, and eye-screw never had one. The hook has no priced option.", settings: { skill: 5, heightMm: 200 }, pk: pack, price: noHookPrice },
    { name: "C. Budget 0, free options only", note: "Only free options pass. Every other part is NOT FREE and the gap to a free plan is shown.", settings: { skill: 5, heightMm: 200, budget: 0 }, pk: pack, price: priceOf },
  ];
  const reading = await read(pack.reader, "birdhouse-full");
  const parts = confirm(reading.parts, reading.parts.map((p) => p.id));
  for (const sc of scenarios) {
    const m = model(sc.pk, parts, sc.settings);
    const options = new Map(parts.map((p) => [p.id, enumerate(sc.pk, p, parts, m, sc.settings, sc.price)]));
    const results = decideParts(sc.pk, parts, options, sc.settings);
    const assembled = assemble({ parts, results, settings: sc.settings, pack: sc.pk, price: sc.price, model: m, readerLabel: "replayed" });
    const base = { ...assembled, manual: instruct({ parts, results, model: m, pack: sc.pk, shopping: assembled.shopping }) };
    box(`RULES: ${sc.name}`, [
      ["SETTINGS", [`skill ${sc.settings.skill}, budget ${sc.settings.budget ?? "unbounded"}`, sc.note]],
      ["PART RESULTS", results.flatMap((r) => describe(r, parts))],
      ["PLAN", [...planLines({ ...base, verdict: "" }), `VERDICT: ${verdict(sc.pk, base, false)}`]],
    ]);
  }
}

const skill = num("skill") ?? 4;
if (skill < 1 || skill > 5) throw new Error("--skill must be 1 to 5");
const budget = num("budget");
const maxMakes = num("maxMakes");
const stepFlag = flag("step");
if (stepFlag && !(STEPS as readonly string[]).includes(stepFlag)) throw new Error(`--step must be one of ${STEPS.join(", ")}`);

console.log("Skeleton Key demo: pack \"example\" (Birdhouse). Reader output is replayed. Prices are seeded. Money is shown as dollars from integer cents.");
if (process.argv.includes("--rules")) await rules();
else
  await run({ skill: skill as Skill, heightMm: 200, ...(budget !== undefined ? { budget } : {}), ...(maxMakes !== undefined ? { maxMakes } : {}) }, stepFlag as Step | undefined);
