import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createSession, type Session } from "../../../core/engine";
import type { Pack, Sample } from "../../../core/pack";
import type { Part, PartResult, Plan, Settings, Skill } from "../../../core/types";
import costumePack from "../../../packs/costume";
import examplePack from "../../../packs/example";
import papercraftPack from "../../../packs/papercraft";
import { countsOf, dollarsToCents, SKILLS, statusOf, treeOrder, type Counts, type Tone } from "./lib";
import { ModelView } from "./ModelView";

// Add a pack here and it shows up in the picker.
const PACKS: Pack[] = [examplePack, costumePack, papercraftPack];
// A sensible starting height per pack: a costume is a person, the others sit on a table.
const HEIGHT: Record<string, number> = { costume: 1700 };
const startFor = (pack: Pack): Settings => ({ skill: 2, heightMm: HEIGHT[pack.id] ?? 300 });

// Real photos for the costume samples (see apps/closet-necromancer/public/samples/CREDITS.md).
const PHOTOS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>("../../closet-necromancer/public/samples/*.jpg", { eager: true, query: "?url", import: "default" })).map(
    ([path, url]) => [path.split("/").pop()!.replace(/\.jpg$/, ""), url],
  ),
);

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function App() {
  // ?pack=<id> opens a pack directly, so a link can point at one.
  const [packId, setPackId] = useState(() => {
    const asked = new URLSearchParams(location.search).get("pack");
    return PACKS.some((p) => p.id === asked) ? asked! : PACKS[0]!.id;
  });
  const pack = PACKS.find((p) => p.id === packId)!;
  const choose = (id: string) => {
    setPackId(id);
    history.replaceState(null, "", `?pack=${encodeURIComponent(id)}`);
  };
  return <Lab key={pack.id} pack={pack} packs={PACKS} onPack={choose} />;
}

function Lab({ pack, packs, onPack }: { pack: Pack; packs: Pack[]; onPack: (id: string) => void }) {
  const ref = useRef<Session | null>(null);
  ref.current ??= createSession({ pack, settings: startFor(pack) });
  const s = ref.current;

  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  const [sampleId, setSampleId] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const read = useCallback(
    async (sample: Sample) => {
      setSampleId(sample.id);
      setReading(true);
      setOpen(null);
      s.setPrice((key) => sample.prices[key] ?? null);
      try {
        await s.read(sample.picture);
        setError(null);
      } catch (e) {
        setError(`Read failed: ${errText(e)}`);
      } finally {
        setReading(false);
        bump();
      }
    },
    [s],
  );

  useEffect(() => {
    const first = pack.samples[0];
    if (first) void read(first);
  }, [pack, read]);

  const act = (f: () => void) => {
    try {
      f();
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
    bump();
  };

  // tick is the session's version: every action bumps it and the plan is rebuilt.
  const parts = useMemo(() => s.parts(), [s, tick]);
  const planned = useMemo((): { plan: Plan | null; planError: string | null } => {
    try {
      return { plan: s.plan(), planError: null };
    } catch (e) {
      return { plan: null, planError: errText(e) };
    }
  }, [s, tick]);
  const { plan, planError } = planned;

  const settings = s.settings;
  const fmt = pack.objective.format;
  const names = Object.fromEntries(parts.map((p) => [p.id, p.label]));
  const byId = new Map<string, PartResult>(plan?.parts.map((r) => [r.partId, r]) ?? []);
  const statuses = Object.fromEntries(parts.map((p) => [p.id, statusOf(byId.get(p.id), fmt, (id) => names[id] ?? id)]));
  const tones: Record<string, Tone> = Object.fromEntries(Object.entries(statuses).map(([id, st]) => [id, st.tone]));
  const counts = plan ? countsOf(plan, parts) : null;
  const own = new Set(settings.own ?? []);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <span className="mark" aria-hidden>◆</span>
          <div>
            <h1>Skeleton Lab</h1>
            <p>Picture in, plan out. Change anything and the plan updates.</p>
          </div>
        </div>
        <label className="pack-pick">
          <span>Pack</span>
          <select value={pack.id} onChange={(e) => onPack(e.target.value)} disabled={packs.length < 2}>
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      <Pipeline counts={counts} plan={plan} reading={reading} />

      <div className="grid">
        <aside className="side">
          <section className="card">
            <h2>Picture</h2>
            <div className="samples">
              {pack.samples.map((sm) => (
                <button key={sm.id} className={`sample${sm.id === sampleId ? " on" : ""}`} aria-pressed={sm.id === sampleId} onClick={() => void read(sm)}>
                  <span className="thumb" aria-hidden>
                    {PHOTOS[sm.id] ? <img src={PHOTOS[sm.id]} alt="" /> : sm.reading.length}
                  </span>
                  <span>
                    <strong>{sm.name}</strong>
                    <small>{sm.reading.length} parts recorded</small>
                  </span>
                </button>
              ))}
            </div>
            <p className="hint">Samples replay a saved reading. No AI call is made.{pack.samples.some((x) => PHOTOS[x.id]) ? " Photos: see CREDITS.md." : ""}</p>
          </section>

          <section className="card">
            <h2>You</h2>
            <SkillPicker pack={pack} value={settings.skill} onChange={(skill) => act(() => s.setSettings({ skill }))} />
            <HeightInput value={settings.heightMm} onChange={(heightMm) => act(() => s.setSettings({ heightMm }))} />
            <BudgetPicker value={settings.budget} fmt={fmt} onChange={(budget) => act(() => s.setSettings({ budget }))} />
            <MakesPicker value={settings.maxMakes} onChange={(maxMakes) => act(() => s.setSettings({ maxMakes }))} />
          </section>
        </aside>

        <main className="main">
          {(error || planError) && (
            <div className="alert" role="alert">
              <strong>The engine said no.</strong> {error ?? planError}
            </div>
          )}

          {plan && counts && <VerdictCard plan={plan} counts={counts} fmt={fmt} />}

          <div className="cols">
            <section className="card">
              <div className="card-head">
                <h2>Parts</h2>
                <button className="ghost" onClick={() => sampleId && void read(pack.samples.find((x) => x.id === sampleId)!)} disabled={!sampleId || reading}>
                  Reset
                </button>
              </div>
              {reading ? (
                <div className="loading" aria-busy>
                  <span /> <span /> <span />
                </div>
              ) : parts.length === 0 ? (
                <p className="empty">Nothing found in the picture.</p>
              ) : (
                <ul className="parts">
                  {treeOrder(parts).map(({ part, depth }) => (
                    <PartRow
                      key={part.id}
                      part={part}
                      depth={depth}
                      category={pack.categories[part.category]?.label ?? part.category}
                      status={statuses[part.id]!}
                      result={byId.get(part.id)}
                      fmt={fmt}
                      owned={own.has(part.id)}
                      open={open === part.id}
                      lit={hover === part.id}
                      onHover={setHover}
                      onOpen={() => setOpen(open === part.id ? null : part.id)}
                      onConfirm={() => act(() => s.confirmPart(part.id))}
                      onOwn={() => act(() => s.setSettings({ own: own.has(part.id) ? [...own].filter((x) => x !== part.id) : [...own, part.id] }))}
                      onRemove={() => act(() => s.removePart(part.id))}
                    />
                  ))}
                </ul>
              )}
              <AddPart pack={pack} parts={parts} onAdd={(p) => act(() => void s.addPart(p))} />
            </section>

            <div className="stack">
              <section className="card">
                <h2>Model</h2>
                <ModelView model={plan?.model ?? null} tones={tones} names={names} hover={hover} onHover={setHover} />
                <Legend />
              </section>
              {plan && <Shopping plan={plan} fmt={fmt} />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

// ---------- pieces ----------

const STEPS = ["Read", "Confirm", "Model", "Enumerate", "Decide", "Assemble", "Verdict"] as const;

function Pipeline({ counts, plan, reading }: { counts: Counts | null; plan: Plan | null; reading: boolean }) {
  const m = plan?.model;
  const notes: [string, "ok" | "warn" | "idle"][] = [
    reading ? ["reading…", "idle"] : [`${counts?.parts ?? 0} parts${plan?.readerLabel ? " · replayed" : ""}`, "ok"],
    counts?.waiting ? [`${counts.waiting} to confirm`, "warn"] : ["all sure", "ok"],
    !m ? ["—", "idle"] : m === "model unavailable" ? ["unavailable", "warn"] : [`${m.solids.length} solids`, "ok"],
    [`${counts?.optionsChecked ?? 0} options`, "ok"],
    counts?.blocked ? [`${counts.blocked} too hard`, "warn"] : [`${counts?.chosen ?? 0} chosen`, "ok"],
    [`${plan?.shopping.length ?? 0} to buy`, "ok"],
    plan ? ["done", "ok"] : ["—", "idle"],
  ];
  return (
    <ol className="pipeline" aria-label="Engine steps">
      {STEPS.map((name, i) => (
        <li key={name} className={`step ${notes[i]![1]}`}>
          <span className="n">{i + 1}</span>
          <span className="name">{name}</span>
          <span className="note">{notes[i]![0]}</span>
        </li>
      ))}
    </ol>
  );
}

function VerdictCard({ plan, counts, fmt }: { plan: Plan; counts: Counts; fmt: (c: number) => string }) {
  const chips: [string, string, "ok" | "warn"][] = [];
  if (counts.waiting) chips.push(["To confirm", String(counts.waiting), "warn"]);
  if (counts.blocked) chips.push(["Too hard", String(counts.blocked), "warn"]);
  if (plan.unpriced) chips.push(["No price", String(plan.unpriced), "warn"]);
  if (plan.sharedSavings > 0) chips.push(["Shared saves", fmt(plan.sharedSavings), "ok"]);
  if (plan.overage) chips.push(["Over budget", fmt(plan.overage), "warn"]);
  if (plan.gap) chips.push(["Not free by", fmt(plan.gap), "warn"]);
  return (
    <section className="verdict" aria-live="polite">
      <div className="total">
        <span className="label">Total</span>
        <span className="value">{fmt(plan.totalCents)}</span>
      </div>
      <div className="say">
        <p>{plan.verdict}</p>
        {chips.length > 0 && (
          <div className="chips">
            {chips.map(([k, v, tone]) => (
              <span key={k} className={`chip ${tone}`}>
                {k} <b>{v}</b>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

interface RowProps {
  part: Part;
  depth: number;
  category: string;
  status: ReturnType<typeof statusOf>;
  result: PartResult | undefined;
  fmt: (c: number) => string;
  owned: boolean;
  open: boolean;
  lit: boolean;
  onHover: (id: string | null) => void;
  onOpen: () => void;
  onConfirm: () => void;
  onOwn: () => void;
  onRemove: () => void;
}

function PartRow({ part, depth, category, status, result, fmt, owned, open, lit, onHover, onOpen, onConfirm, onOwn, onRemove }: RowProps) {
  const pct = Math.round(part.confidence * 100);
  const excluded = result && "excluded" in result ? result.excluded : [];
  return (
    <li className={`part${lit ? " lit" : ""}`} style={{ "--depth": depth } as CSSProperties} onMouseEnter={() => onHover(part.id)} onMouseLeave={() => onHover(null)}>
      <div className="row">
        <span className={`dot tone-${status.tone}`} aria-hidden />
        <div className="what">
          <div className="title">
            {part.label}
            {part.copies > 1 && <span className="copies">×{part.copies}</span>}
          </div>
          <div className="meta">
            <span className="cat" title={category}>{category}</span>
            <span className={`conf${part.confidence < 0.6 ? " low" : ""}`} title={`${pct}% sure`}>
              <i style={{ width: `${pct}%` }} />
            </span>
            <span className="pct">{pct}% sure</span>
          </div>
        </div>
        <div className="outcome">
          <span className={`badge tone-${status.tone}`}>{status.badge}</span>
          <span className="cost">{status.cents === null ? "—" : fmt(status.cents * (status.tone === "buy" || status.tone === "make" ? part.copies : 1))}</span>
        </div>
      </div>
      <div className="row2">
        <span className="detail">{status.detail}</span>
        <span className="actions">
          {result?.status === "needsConfirm" && (
            <button className="primary sm" onClick={onConfirm}>
              Confirm
            </button>
          )}
          <button className={`sm${owned ? " on" : ""}`} aria-pressed={owned} onClick={onOwn}>
            I own it
          </button>
          {excluded.length > 0 && (
            <button className="sm ghost" aria-expanded={open} onClick={onOpen}>
              {open ? "Hide" : "Why"}
            </button>
          )}
          <button className="sm ghost" aria-label={`Remove ${part.label}`} onClick={onRemove}>
            ✕
          </button>
        </span>
      </div>
      {open && excluded.length > 0 && (
        <ul className="why">
          {excluded.map((x) => (
            <li key={x.option.id}>
              <span>{x.option.tier}</span>
              <span className="muted">{x.option.kind}</span>
              <span>{x.option.cost === null ? "no price" : fmt(x.option.cost)}</span>
              <span className="reason">{x.reason}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Shopping({ plan, fmt }: { plan: Plan; fmt: (c: number) => string }) {
  return (
    <section className="card">
      <h2>Shopping list</h2>
      {plan.shopping.length === 0 ? (
        <p className="empty">Nothing to buy.</p>
      ) : (
        <table className="shop">
          <tbody>
            {plan.shopping.map((l) => (
              <tr key={l.key}>
                <td>
                  <a href={l.price.url} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                  <small>
                    {l.price.kind} · {l.price.source} · {l.price.capturedAt}
                  </small>
                </td>
                <td className="qty">×{l.qty}</td>
                <td className="num">{fmt(l.cents)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Total</td>
              <td className="num">{fmt(plan.totalCents)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      {plan.links.length > 0 && (
        <details className="links">
          <summary>Search links ({plan.links.length})</summary>
          {plan.links.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
              {l.label}
            </a>
          ))}
        </details>
      )}
    </section>
  );
}

function SkillPicker({ pack, value, onChange }: { pack: Pack; value: Skill; onChange: (s: Skill) => void }) {
  const info = pack.skillScale[value];
  return (
    <div className="field">
      <span className="flabel">Skill</span>
      <div className="seg" role="radiogroup" aria-label="Skill">
        {SKILLS.map((n) => (
          <button key={n} role="radio" aria-checked={n === value} className={n === value ? "on" : ""} onClick={() => onChange(n)} title={pack.skillScale[n].label}>
            {n}
          </button>
        ))}
      </div>
      <p className="hint">
        <strong>{info.label}.</strong> e.g. {info.example}
      </p>
    </div>
  );
}

function HeightInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="field">
      <label className="flabel" htmlFor="h">
        Height <output>{value} mm</output>
      </label>
      <input id="h" type="range" min={100} max={2000} step={10} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function BudgetPicker({ value, fmt, onChange }: { value: number | undefined; fmt: (c: number) => string; onChange: (b: number | undefined) => void }) {
  const mode = value === undefined ? "none" : value === 0 ? "free" : "cap";
  const [text, setText] = useState(value && value > 0 ? (value / 100).toFixed(2) : "30");
  const cents = dollarsToCents(text);
  return (
    <div className="field">
      <span className="flabel">Budget</span>
      <div className="seg" role="radiogroup" aria-label="Budget">
        <button role="radio" aria-checked={mode === "none"} className={mode === "none" ? "on" : ""} onClick={() => onChange(undefined)}>
          No limit
        </button>
        <button role="radio" aria-checked={mode === "free"} className={mode === "free" ? "on" : ""} onClick={() => onChange(0)}>
          Free only
        </button>
        <button role="radio" aria-checked={mode === "cap"} className={mode === "cap" ? "on" : ""} onClick={() => onChange(cents && cents > 0 ? cents : 3000)}>
          Up to
        </button>
      </div>
      {mode === "cap" && (
        <div className="money">
          <span>$</span>
          <input
            inputMode="decimal"
            value={text}
            aria-label="Budget in dollars"
            aria-invalid={cents === null}
            onChange={(e) => {
              setText(e.target.value);
              const c = dollarsToCents(e.target.value);
              if (c !== null && c > 0) onChange(c);
            }}
          />
          {cents === null && <small className="bad">Type dollars, like 24.50</small>}
          {cents !== null && <small className="muted">{fmt(cents)}</small>}
        </div>
      )}
    </div>
  );
}

function MakesPicker({ value, onChange }: { value: number | undefined; onChange: (n: number | undefined) => void }) {
  return (
    <div className="field">
      <span className="flabel">Things to make yourself</span>
      <div className="seg" role="radiogroup" aria-label="Most parts to make">
        <button role="radio" aria-checked={value === undefined} className={value === undefined ? "on" : ""} onClick={() => onChange(undefined)}>
          Any
        </button>
        {[0, 1, 2, 3].map((n) => (
          <button key={n} role="radio" aria-checked={value === n} className={value === n ? "on" : ""} onClick={() => onChange(n)}>
            {n === 0 ? "None" : `≤ ${n}`}
          </button>
        ))}
      </div>
    </div>
  );
}

function AddPart({ pack, parts, onAdd }: { pack: Pack; parts: Part[]; onAdd: (p: { category: string; label: string; parent: string | null }) => void }) {
  const cats = Object.entries(pack.categories);
  const [category, setCategory] = useState(cats[0]?.[0] ?? "");
  const [label, setLabel] = useState("");
  const [parent, setParent] = useState("");
  return (
    <form
      className="add"
      onSubmit={(e) => {
        e.preventDefault();
        const name = label.trim() || pack.categories[category]?.label || category;
        onAdd({ category, label: name, parent: parent || null });
        setLabel("");
      }}
    >
      <select aria-label="Part type" value={category} onChange={(e) => setCategory(e.target.value)}>
        {cats.map(([id, c]) => (
          <option key={id} value={id}>
            {c.label}
          </option>
        ))}
      </select>
      <input aria-label="Part name" placeholder="Name (optional)" value={label} onChange={(e) => setLabel(e.target.value)} />
      <select aria-label="Attached to" value={parent} onChange={(e) => setParent(e.target.value)}>
        <option value="">on its own</option>
        {parts.map((p) => (
          <option key={p.id} value={p.id}>
            on {p.label}
          </option>
        ))}
      </select>
      <button className="primary" type="submit">
        Add part
      </button>
    </form>
  );
}

function Legend() {
  const items: [Tone, string][] = [
    ["buy", "Buy"],
    ["make", "Make"],
    ["free", "Free"],
    ["own", "Own"],
    ["blocked", "Too hard"],
    ["warn", "No price"],
    ["wait", "Unsure"],
  ];
  return (
    <div className="legend">
      {items.map(([t, l]) => (
        <span key={t}>
          <i className={`dot tone-${t}`} /> {l}
        </span>
      ))}
    </div>
  );
}
