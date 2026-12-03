import { useMemo, useRef, useState, type ReactNode } from "react";
import { confirm, createSession, formatDollars, type Part, type PartResult, type Plan, type Price, type Skill } from "../../../core/index";
import pack from "../../../packs/example";
import { addPart, parseBudget, removePart, renamePart, toggle, viewRects } from "./helpers";

const HEIGHT_MM = 300;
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
  const [parts, setParts] = useState<Part[]>([]);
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
    const s = (sessionRef.current ??= createSession({ pack, settings: { skill, heightMm: HEIGHT_MM } }));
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

  const budget = parseBudget(budgetText);
  const out = useMemo(() => {
    const s = sessionRef.current;
    if (!s || !loaded) return null;
    try {
      s.setParts(confirm(parts, [...confirmed]));
      s.setSettings({
        skill,
        heightMm: HEIGHT_MM,
        budget: budget.ok ? budget.cents : undefined,
        maxMakes: unlimited ? undefined : maxMakes,
        own: [...own],
      });
      return { plan: s.plan() as Plan, parts: s.parts(), calls: s.stats.enumerateCalls, error: "" };
    } catch (e) {
      return { plan: null, parts: s.parts(), calls: s.stats.enumerateCalls, error: e instanceof Error ? e.message : String(e) };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, parts, confirmed, own, skill, budgetText, unlimited, maxMakes]);

  if (!out) return <p>Loading...</p>;
  const { plan } = out;
  const label = (id: string) => parts.find((p) => p.id === id)?.label ?? id;
  const sample = pack.samples.find((s) => s.id === sampleId)!;
  const held = (p: Part) => out.parts.find((x) => x.id === p.id)?.needsConfirm ?? false;
  const rects = plan && plan.model !== "model unavailable" ? viewRects(plan.model, view) : null;

  return (
    <main>
      <header>
        <h1>Skeleton playground</h1>
        <p>
          Pack: {pack.name}. Reader: fixture, labelled <b>replayed</b>. Prices: <b>seeded</b>. Enumerate calls so far: {out.calls}.
        </p>
      </header>
      {out.error && <p className="error">Pipeline error: {out.error}</p>}
      <div className="steps">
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

        <Panel n={2} title="Confirm" input="Parts, and your edits." output="Parts below 0.6 wait out of totals until confirmed.">
          <ul className="parts">
            {parts.map((p) => {
              const isHeld = held(p);
              return (
                <li key={p.id} className={isHeld ? "faded" : ""}>
                  {isHeld && <b>? </b>}
                  <input aria-label={`rename ${p.id}`} value={p.label} onChange={(e) => setParts(renamePart(parts, p.id, e.target.value))} />
                  <small> {p.confidence < 1 ? p.confidence : "added"}</small>
                  <label>
                    <input type="checkbox" checked={confirmed.has(p.id)} disabled={p.confidence >= 0.6} onChange={() => setConfirmed(toggle(confirmed, p.id))} />
                    confirmed
                  </label>
                  <label>
                    <input type="checkbox" checked={own.has(p.id)} onChange={() => setOwn(toggle(own, p.id))} />
                    own
                  </label>
                  <button onClick={() => setParts(removePart(parts, p.id))}>remove</button>
                </li>
              );
            })}
          </ul>
          <fieldset>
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
          </fieldset>
        </Panel>

        <Panel n={3} title="Model" input="Confirmed parts and the pack's shape priors." output={`Boxes in mm, ${HEIGHT_MM} mm tall.`}>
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
