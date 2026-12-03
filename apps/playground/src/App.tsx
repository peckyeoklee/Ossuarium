import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { aiReader, buildPrompt, confirm, confirmAllReader, createSession, read as readPicture, replayReader, formatDollars, type Part, type PartResult, type Plan, type Price, type Skill } from "../../../core/index";
import pack from "../../../packs/example";
import { ReaderBox } from "./ReaderBox";
import { fileToDataUrl, proxyTransport, type ProxyStatus } from "./readerClient";
import {
  EXAMPLE_PARTS_JSON,
  addPart,
  draftToPart,
  emptyPriceDraft,
  newDraft,
  parseBudget,
  parsePartsJson,
  parsePrices,
  partToDraft,
  partsToJson,
  removePart,
  renamePart,
  toggle,
  viewRects,
  type Draft,
  type PriceDraft,
} from "./helpers";

const SKILLS: Skill[] = [1, 2, 3, 4, 5];

function PriceLine({ p }: { p: Price }) {
  return (
    <span className="price">
      {formatDollars(p.cents)} {p.currency}, {p.source}, <a href={p.url}>{p.url}</a>, captured {p.capturedAt}, <b>{p.kind}</b>
    </span>
  );
}

function Panel({ n, title, input, output, children }: { n: number; title: string; input: string; output: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h2>
        {n}. {title}
      </h2>
      <p className="expect">
        <b>Input expected:</b> {input}
      </p>
      <p className="expect">
        <b>Output expected:</b> {output}
      </p>
      {children}
    </section>
  );
}

function ResultLine({ r, label }: { r: PartResult; label: string }) {
  if (r.status === "needsConfirm") return <li className="faded">{label}: waiting for you to confirm</li>;
  return (
    <li>
      <b>{label}</b>: {r.status}
      {r.status === "chosen" && (
        <>
          {" "}
          {r.option.id} ({r.option.kind}, {r.option.tier}, skill {r.option.skill}) {r.option.cost === null ? "no price found" : formatDollars(r.option.cost)}
          {r.coveredBy ? `, covered by ${r.coveredBy}` : ""}
          {r.option.price && (
            <div>
              <PriceLine p={r.option.price} />
            </div>
          )}
        </>
      )}
      {r.status === "blocked" && <> needs skill {r.lowestSkillNeeded}</>}
      {r.status === "unpriced" && <> no price found</>}
      {r.status === "notFree" && <> over budget by {formatDollars(r.gapCents)}</>}
    </li>
  );
}

export function App() {
  const sessionRef = useRef<ReturnType<typeof createSession> | null>(null);
  const [sampleId, setSampleId] = useState(pack.samples[0]!.id);
  const [sampleParts, setParts] = useState<Part[]>([]);
  const [mode, setMode] = useState<"sample" | "own">("sample");
  const own_ = mode === "own";
  const ownRef = useRef<ReturnType<typeof createSession> | null>(null);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [heightText, setHeightText] = useState("300");
  const [jsonText, setJsonText] = useState("");
  const [jsonError, setJsonError] = useState("");
  const [pictureUrl, setPictureUrl] = useState("");
  const [pictureNote, setPictureNote] = useState("");
  const [ownReadNote, setOwnReadNote] = useState("");
  const [pictureData, setPictureData] = useState("");
  const [proxy, setProxy] = useState<ProxyStatus>({ up: false });
  const [reading, setReading] = useState(false);
  const [readMsg, setReadMsg] = useState("");
  const [shown, setShown] = useState<{ label: string; parts: Part[] } | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, PriceDraft>>({});
  const [keys, setKeys] = useState<string[]>([]);
  const keysRef = useRef(new Set<string>());
  const lastPricesRef = useRef<unknown>(null);
  const ownParts = useMemo(() => drafts.map(draftToPart), [drafts]);
  const parts = own_ ? ownParts : sampleParts;
  const parsedPrices = useMemo(() => parsePrices(priceDrafts), [priceDrafts]);
  const categoryIds = Object.keys(pack.categories);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [own, setOwn] = useState<Set<string>>(new Set());
  const [skill, setSkill] = useState<Skill>(3);
  const [budgetText, setBudgetText] = useState("");
  const [unlimited, setUnlimited] = useState(true);
  const [maxMakes, setMaxMakes] = useState(2);
  const [view, setView] = useState<"front" | "side">("front");
  const [readError, setReadError] = useState("");
  const [draft, setDraft] = useState({ category: Object.keys(pack.categories)[0]!, label: "", parent: "" });
  const [loaded, setLoaded] = useState(false);

  async function load(id: string) {
    const sample = pack.samples.find((s) => s.id === id)!;
    const s = (sessionRef.current ??= createSession({ pack, settings: { skill, heightMm: Number(heightText) || 300 } }));
    s.setPrice((k) => sample.prices[k] ?? null);
    try {
      await s.read(sample.picture);
      setReadError("");
      setParts(s.parts());
    } catch (e) {
      setReadError(String(e));
    }
    setSampleId(id);
    setConfirmed(new Set());
    setOwn(new Set());
    setLoaded(true);
  }
  if (!loaded && !sessionRef.current) void load(sampleId);

  async function switchMode(next: "sample" | "own") {
    setMode(next);
    if (next !== "own") return;
    // Read step in own mode: the engine's default confirm-all reader gets the typed parts. No model is called.
    const s = (ownRef.current ??= createSession({ pack, settings: { skill, heightMm: Number(heightText) || 300 }, reader: confirmAllReader }));
    try {
      await s.read(ownParts);
      setOwnReadNote(`default confirm-all reader returned ${s.parts().length} typed part(s)`);
    } catch (e) {
      setOwnReadNote(`default reader refused the typed parts: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function changePicture(file: File | undefined) {
    if (pictureUrl) URL.revokeObjectURL(pictureUrl);
    setPictureUrl("");
    setPictureNote("");
    setPictureData("");
    if (!file) return;
    if (file.type !== "image/png" && file.type !== "image/jpeg") {
      setPictureNote("Use a png or jpg file.");
      return;
    }
    setPictureUrl(URL.createObjectURL(file));
    setPictureNote(`${file.name} (read only when you click "Read picture")`);
    fileToDataUrl(file).then(setPictureData, () => setPictureNote("Could not read that file."));
  }

  const canRead = proxy.up && proxy.hasKey && pictureData !== "";
  function showParts(label: string, got: Part[]) {
    setDrafts(got.map(partToDraft));
    setConfirmed(new Set());
    setShown({ label, parts: got });
  }
  async function readLive() {
    setReading(true);
    setReadMsg("");
    try {
      const reader = aiReader({ transport: proxyTransport(), prompt: buildPrompt(pack), categories: categoryIds });
      const r = await readPicture(reader, pictureData, 35_000);
      showParts("live reading (model output)", r.parts);
    } catch (e) {
      setReadMsg(e instanceof Error ? e.message : "the read failed; try again or use a sample");
    } finally {
      setReading(false);
    }
  }
  async function readSample() {
    setReadMsg("");
    try {
      const r = await readPicture(replayReader(pack.samples[0]!.reading), null);
      showParts(r.label ?? "replayed", r.parts);
    } catch (e) {
      setReadMsg(e instanceof Error ? e.message : "the sample failed");
    }
  }

  function applyJson() {
    const r = parsePartsJson(jsonText, categoryIds);
    if (!r.ok) return setJsonError(r.error);
    setJsonError("");
    setDrafts(r.parts.map(partToDraft));
    setConfirmed(new Set());
  }
  const patchDraft = (i: number, patch: Partial<Draft>) => setDrafts(drafts.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const budget = parseBudget(budgetText);
  const out = useMemo(() => {
    const s = own_ ? ownRef.current : sessionRef.current;
    if (!s || !loaded) return null;
    try {
      if (own_) {
        drafts.forEach((d, i) => {
          if (d.id.trim() === "") throw new Error(`row ${i + 1}: id is blank`);
        });
        if (lastPricesRef.current !== parsedPrices) {
          s.setPrice((k) => {
            keysRef.current.add(k);
            return parsedPrices.map[k] ?? null;
          });
          lastPricesRef.current = parsedPrices;
        }
      }
      s.setParts(confirm(parts, [...confirmed]));
      s.setSettings({
        skill,
        heightMm: heightText.trim() === "" ? NaN : Number(heightText),
        budget: budget.ok ? budget.cents : undefined,
        maxMakes: unlimited ? undefined : maxMakes,
        own: [...own],
      });
      return { plan: s.plan() as Plan, parts: s.parts(), calls: s.stats.enumerateCalls, error: "" };
    } catch (e) {
      return { plan: null, parts: s.parts(), calls: s.stats.enumerateCalls, error: e instanceof Error ? e.message : String(e) };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, mode, parts, confirmed, own, skill, budgetText, unlimited, maxMakes, heightText, parsedPrices]);

  useEffect(() => {
    if (keysRef.current.size !== keys.length) setKeys([...keysRef.current].sort());
  });

  if (!out) return <p>Loading...</p>;
  const { plan } = out;
  const label = (id: string) => parts.find((p) => p.id === id)?.label ?? id;
  const sample = pack.samples.find((s) => s.id === sampleId)!;
  const held = (p: Part) => p.confidence < 0.6 && !confirmed.has(p.id);
  const rects = plan && plan.model !== "model unavailable" ? viewRects(plan.model, view) : null;

  return (
    <main>
      <header>
        <h1>Skeleton playground</h1>
        <p>
          Pack: {pack.name}. {own_ ? "Reader: none connected (default confirm-all reader). Prices: typed by hand, labelled " : "Reader: fixture, labelled "}
          <b>{own_ ? "seeded" : "replayed"}</b>
          {own_ ? "" : <>. Prices: <b>seeded</b></>}. Enumerate calls so far: {out.calls}.
        </p>
        <p>
          <label>
            <input type="radio" checked={!own_} onChange={() => void switchMode("sample")} /> Built-in samples
          </label>{" "}
          <label>
            <input type="radio" checked={own_} onChange={() => void switchMode("own")} /> Your own input
          </label>
        </p>
      </header>
      {out.error && <p className="error">Pipeline error: {out.error}</p>}
      <div className="steps">
        {own_ ? (
          <Panel n={1} title="Read" input="Parts you type or paste, and an optional picture (png or jpg, shown only)." output="Your parts, run through the default confirm-all reader.">
            <ReaderBox onStatus={setProxy} />
            {!(proxy.up && proxy.hasKey) && <p className="error">No vision reader connected: add the parts yourself</p>}
            {ownReadNote && <p>{ownReadNote}</p>}
            <label>
              Picture (display only)
              <input type="file" accept="image/png,image/jpeg" onChange={(e) => changePicture(e.target.files?.[0])} />
            </label>
            {pictureNote && <p>{pictureNote}</p>}
            <button disabled={!canRead || reading} onClick={() => void readLive()}>
              {reading ? "Reading..." : "Read picture"}
            </button>{" "}
            <button onClick={() => void readSample()}>Use the replayed sample reading</button>
            {!canRead && <small> Read picture needs the local server, a saved key and a picture.</small>}
            {readMsg && <p className="error">{readMsg}</p>}
            {shown && (
              <div>
                <p>
                  <i>{shown.label}</i>
                </p>
                <ul className="parts">
                  {shown.parts.map((p) => (
                    <li key={p.id} className={p.confidence < 0.6 ? "faded" : ""}>
                      {p.confidence < 0.6 && <b>? </b>}
                      {p.label} ({p.category}), confidence {p.confidence}, parent {p.parent ?? "none"}, copies {p.copies}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {pictureUrl && <img src={pictureUrl} alt="your upload" style={{ maxWidth: "100%", maxHeight: 160 }} />}
            <table>
              <thead>
                <tr>
                  <th>id</th>
                  <th>category</th>
                  <th>label</th>
                  <th>conf 0-1</th>
                  <th>parent</th>
                  <th>copies</th>
                  <th>no solid</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {drafts.map((d, i) => (
                  <tr key={i} className={d.confidence.trim() !== "" && Number(d.confidence) < 0.6 ? "faded" : ""}>
                    <td>
                      <input aria-label={`row ${i + 1} id`} size={8} value={d.id} onChange={(e) => patchDraft(i, { id: e.target.value })} />
                    </td>
                    <td>
                      <select aria-label={`row ${i + 1} category`} value={d.category} onChange={(e) => patchDraft(i, { category: e.target.value })}>
                        {categoryIds.map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input aria-label={`row ${i + 1} label`} size={10} value={d.label} onChange={(e) => patchDraft(i, { label: e.target.value })} />
                    </td>
                    <td>
                      <input aria-label={`row ${i + 1} confidence`} size={4} value={d.confidence} onChange={(e) => patchDraft(i, { confidence: e.target.value })} />
                    </td>
                    <td>
                      <select aria-label={`row ${i + 1} parent`} value={d.parent} onChange={(e) => patchDraft(i, { parent: e.target.value })}>
                        <option value="">none (root)</option>
                        {drafts.map((x, j) => (
                          <option key={j} value={x.id}>
                            {x.id}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input aria-label={`row ${i + 1} copies`} size={3} value={d.copies} onChange={(e) => patchDraft(i, { copies: e.target.value })} />
                    </td>
                    <td>
                      <input type="checkbox" aria-label={`row ${i + 1} no solid`} checked={d.noSolid} onChange={(e) => patchDraft(i, { noSolid: e.target.checked })} />
                    </td>
                    <td>
                      <button onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}>delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button onClick={() => setDrafts([...drafts, newDraft(drafts, categoryIds[0]!)])}>add row</button>{" "}
            <button onClick={() => setDrafts(sampleParts.map(partToDraft))}>copy the sample's parts here</button>
            {out.error ? <p className="error">Engine says: {out.error}</p> : <p>Parts are valid.</p>}
            <p>Each row is one part. Exactly one row has parent "none (root)". Confidence below 0.6 shows "?" and stays out of totals until confirmed; 0.6 passes.</p>
            <label>
              Paste parts JSON
              <textarea rows={6} style={{ width: "100%" }} value={jsonText} placeholder={EXAMPLE_PARTS_JSON} onChange={(e) => setJsonText(e.target.value)} />
            </label>
            <button onClick={applyJson}>use this JSON</button> <button onClick={() => setJsonText(partsToJson(ownParts))}>copy current parts as JSON</button>{" "}
            <button onClick={() => void navigator.clipboard?.writeText(partsToJson(ownParts))}>copy to clipboard</button>
            {jsonError && <p className="error">{jsonError}</p>}
            <p>
              <small>
                Categories: {categoryIds.join(", ")}. Fields: id, category, label, confidence, parent (id or null), copies (default 1), shape (optional: null for no solid).
              </small>
            </p>
          </Panel>
        ) : (
          <Panel n={1} title="Read" input="A picture (here: a sample name)." output="Parts with a confidence from 0 to 1.">
            <select value={sampleId} onChange={(e) => void load(e.target.value)}>
              {pack.samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <p>picture: "{String(sample.picture)}"</p>
            {readError && <p className="error">{readError}</p>}
            <ul>
              {sample.reading.map((p) => (
                <li key={p.id}>
                  {p.label}, confidence {p.confidence}, parent {p.parent ?? "none"}, copies {p.copies}
                </li>
              ))}
            </ul>
            <p>
              <i>replayed</i>
            </p>
          </Panel>
        )}

        <Panel n={2} title="Confirm" input="Parts, and your edits." output="Parts below 0.6 wait out of totals until confirmed.">
          <ul className="parts">
            {parts.map((p) => {
              const isHeld = held(p);
              return (
                <li key={p.id} className={isHeld ? "faded" : ""}>
                  {isHeld && <b>? </b>}
                  {own_ ? <span>{p.label || p.id}</span> : <input aria-label={`rename ${p.id}`} value={p.label} onChange={(e) => setParts(renamePart(parts, p.id, e.target.value))} />}
                  <small> {p.confidence < 1 ? p.confidence : "added"}</small>
                  <label>
                    <input type="checkbox" checked={confirmed.has(p.id)} disabled={p.confidence >= 0.6} onChange={() => setConfirmed(toggle(confirmed, p.id))} />
                    confirmed
                  </label>
                  <label>
                    <input type="checkbox" checked={own.has(p.id)} onChange={() => setOwn(toggle(own, p.id))} />
                    own
                  </label>
                  {!own_ && <button onClick={() => setParts(removePart(parts, p.id))}>remove</button>}
                </li>
              );
            })}
          </ul>
          {!own_ && <fieldset>
            <legend>Add a part</legend>
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
              {Object.entries(pack.categories).map(([k, c]) => (
                <option key={k} value={k}>
                  {c.label}
                </option>
              ))}
            </select>
            <input placeholder="name" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} />
            <select value={draft.parent} onChange={(e) => setDraft({ ...draft, parent: e.target.value })}>
              <option value="">no parent (root)</option>
              {parts.map((p) => (
                <option key={p.id} value={p.id}>
                  under {p.label}
                </option>
              ))}
            </select>
            <button
              disabled={draft.label.trim() === ""}
              onClick={() => {
                setParts(addPart(parts, { category: draft.category, label: draft.label.trim(), parent: draft.parent || null }));
                setDraft({ ...draft, label: "" });
              }}
            >
              add
            </button>
          </fieldset>}
        </Panel>

        <Panel n={3} title="Model" input="Confirmed parts and the pack's shape priors." output={`Boxes in mm, ${heightText} mm tall.`}>
          <label>
            Height in mm
            <input value={heightText} inputMode="decimal" onChange={(e) => setHeightText(e.target.value)} />
          </label>
          <label>
            <input type="radio" checked={view === "front"} onChange={() => setView("front")} /> front
          </label>
          <label>
            <input type="radio" checked={view === "side"} onChange={() => setView("side")} /> side
          </label>
          {!plan ? (
            <p>No model (see error).</p>
          ) : !rects ? (
            <p>model unavailable</p>
          ) : (
            <>
              <svg viewBox={`${rects.minX - 10} -10 ${rects.width + 20} ${rects.height + 20}`} className="model" role="img" aria-label={`${view} view of the model`}>
                {rects.rects.map((r) => (
                  <g key={`${r.partId}-${r.copy}`}>
                    <rect x={r.x} y={r.y} width={r.w} height={r.h} />
                    <text x={r.x + r.w / 2} y={r.y + r.h / 2} textAnchor="middle" fontSize={Math.max(8, rects.height / 25)}>
                      {r.partId}
                    </text>
                  </g>
                ))}
              </svg>
              <table>
                <tbody>
                  {plan.model !== "model unavailable" &&
                    plan.model.solids.map((s) => (
                      <tr key={`${s.partId}-${s.copy}`}>
                        <td>
                          {s.partId} #{s.copy + 1}
                        </td>
                        <td>
                          {s.size.map((v) => Math.round(v)).join(" x ")} mm
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </>
          )}
        </Panel>

        <Panel n={4} title="Enumerate" input="One part, the model's solid, and prices from the app." output="Options per part. Some are excluded, with a reason.">
          {own_ && (
            <fieldset>
              <legend>Prices you type (labelled seeded: hand-copied)</legend>
              <p>
                Blank = "no price found". A price needs an amount, a currency, a source name, a URL and a capture date, or it is refused. Keys are what the
                pack asks for ({keys.length === 0 ? "none yet: add parts" : keys.join(", ")}).
              </p>
              {keys.map((k) => {
                const d = priceDrafts[k] ?? emptyPriceDraft();
                const set = (patch: Partial<PriceDraft>) => setPriceDrafts({ ...priceDrafts, [k]: { ...d, ...patch } });
                return (
                  <div key={k}>
                    <b>{k}</b>{" "}
                    <input aria-label={`${k} dollars`} placeholder="$ 3.49" size={6} value={d.dollars} onChange={(e) => set({ dollars: e.target.value })} />
                    <input aria-label={`${k} currency`} placeholder="USD" size={4} value={d.currency} onChange={(e) => set({ currency: e.target.value })} />
                    <input aria-label={`${k} source`} placeholder="source name" size={12} value={d.source} onChange={(e) => set({ source: e.target.value })} />
                    <input aria-label={`${k} url`} placeholder="https://..." size={18} value={d.url} onChange={(e) => set({ url: e.target.value })} />
                    <input aria-label={`${k} date`} placeholder="YYYY-MM-DD" size={10} value={d.capturedAt} onChange={(e) => set({ capturedAt: e.target.value })} />
                    {parsedPrices.errors[k] ? <span className="error"> {parsedPrices.errors[k]}</span> : parsedPrices.map[k] ? <small> seeded</small> : <small> no price found</small>}
                  </div>
                );
              })}
            </fieldset>
          )}
          {!plan ? (
            <p>No plan (see error).</p>
          ) : (
            <ul>
              {plan.parts.map((r) =>
                r.status === "needsConfirm" ? (
                  <li key={r.partId} className="faded">
                    {label(r.partId)}: not enumerated (needs confirm)
                  </li>
                ) : (
                  <li key={r.partId}>
                    <b>{label(r.partId)}</b>
                    {r.excluded.length === 0 ? ": nothing excluded" : ":"}
                    <ul>
                      {r.excluded.map((x) => (
                        <li key={x.option.id}>
                          excluded {x.option.id} ({x.option.kind}, skill {x.option.skill}): {x.reason}
                        </li>
                      ))}
                    </ul>
                  </li>
                ),
              )}
            </ul>
          )}
        </Panel>

        <Panel n={5} title="Decide" input="Options, your skill, budget, maxMakes and own parts." output="One option per part, or the reason there is none.">
          <label>
            Skill {skill}: {pack.skillScale[skill].label}
            <input type="range" min={1} max={5} value={skill} onChange={(e) => setSkill(Number(e.target.value) as Skill)} />
          </label>
          <ul className="scale">
            {SKILLS.map((k) => (
              <li key={k}>
                {k}: {pack.skillScale[k].label}
              </li>
            ))}
          </ul>
          <label>
            Budget in dollars (blank = unbounded)
            <input value={budgetText} inputMode="decimal" onChange={(e) => setBudgetText(e.target.value)} />
          </label>
          {!budget.ok && <p className="error">{budget.error}</p>}
          <label>
            <input type="checkbox" checked={unlimited} onChange={(e) => setUnlimited(e.target.checked)} /> maxMakes unlimited
          </label>
          <label>
            maxMakes {unlimited ? "(unlimited)" : maxMakes}
            <input type="range" min={0} max={8} value={maxMakes} disabled={unlimited} onChange={(e) => setMaxMakes(Number(e.target.value))} />
          </label>
          {plan && (
            <ul>
              {plan.parts.map((r) => (
                <ResultLine key={r.partId} r={r} label={label(r.partId)} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel n={6} title="Assemble" input="The chosen options." output="Shopping list, total, links and shared savings.">
          {plan && (
            <>
              <ul>
                {plan.shopping.map((l) => (
                  <li key={l.key}>
                    {l.label} x{l.qty}: {formatDollars(l.cents)} for {l.partIds.map(label).join(", ")}
                    <div>
                      <PriceLine p={l.price} />
                    </div>
                  </li>
                ))}
              </ul>
              {plan.shopping.length === 0 && <p>Nothing to buy.</p>}
              <p>
                <b>Total: {formatDollars(plan.totalCents)}</b>. Unpriced: {plan.unpriced}
                {plan.unpriced > 0 && " (no price found)"}. Shared savings: {formatDollars(plan.sharedSavings)}.
              </p>
              {plan.overage !== undefined && <p>Over budget by {formatDollars(plan.overage)}.</p>}
              {plan.gap !== undefined && <p>Budget gap: {formatDollars(plan.gap)}.</p>}
              <ul>
                {plan.links.map((l) => (
                  <li key={l.url}>
                    <a href={l.url}>{l.label}</a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel n={7} title="Verdict" input="The plan." output="One line from the pack.">
          <p className="verdict">{plan ? plan.verdict : "No verdict (see error)."}</p>
          {plan?.readerLabel && <p>reader: {plan.readerLabel}</p>}
        </Panel>
      </div>
    </main>
  );
}
