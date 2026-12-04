import type { CSSProperties, DragEvent, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createSession, type Session } from "../../../core/engine";
import type { Pack, Sample } from "../../../core/pack";
import { aiReader, buildPrompt } from "../../../core/readers/ai";
import { read as readPicture } from "../../../core/vision";
import type { Part, Plan, Settings } from "../../../core/types";
import costumePack from "../../../packs/costume";
import examplePack from "../../../packs/example";
import papercraftPack from "../../../packs/papercraft";
import { fileToDataUrl, proxyTransport } from "../../playground/src/readerClient";
import { frontBoxes, lowSure, parseBudget, parseMakes, shoppingText, treeOrder } from "./lib";

const PACKS: Pack[] = [examplePack, papercraftPack, costumePack];
const LABEL: Record<string, string> = { example: "Birdhouse" };
const labelOf = (p: Pack) => LABEL[p.id] ?? p.name;
// A costume is a person; the others sit on a table.
const startFor = (pack: Pack): Settings => ({ skill: 2, heightMm: pack.id === "costume" ? 1700 : 300 });
const STEPS = ["Picture", "Parts", "Size", "Skill", "Plan"] as const;
const niceDate = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
};
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function App() {
  const [packId, setPackId] = useState(() => {
    const asked = new URLSearchParams(location.search).get("pack");
    return PACKS.some((p) => p.id === asked) ? asked! : PACKS[0]!.id;
  });
  const pack = PACKS.find((p) => p.id === packId)!;
  const choose = (id: string) => {
    setPackId(id);
    const q = new URLSearchParams(location.search);
    q.set("pack", id);
    history.replaceState(null, "", `?${q}`);
  };
  return <Flow key={pack.id} pack={pack} onPack={choose} />;
}

type Picture = { kind: "sample"; id: string } | { kind: "own"; url: string; name: string } | null;

function Flow({ pack, onPack }: { pack: Pack; onPack: (id: string) => void }) {
  const ref = useRef<Session | null>(null);
  ref.current ??= createSession({ pack, settings: startFor(pack) });
  const s = ref.current;
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [step, setStep] = useState(() => {
    const n = Number(new URLSearchParams(location.search).get("step"));
    return n >= 1 && n <= 5 ? n - 1 : 0;
  });
  const [picture, setPicture] = useState<Picture>(null);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [budgetText, setBudgetText] = useState("");
  const [makesText, setMakesText] = useState("");
  const [heightText, setHeightText] = useState(String(s.settings.heightMm));

  const allPrices = useMemo(() => Object.assign({}, ...pack.samples.map((x) => x.prices)) as Sample["prices"], [pack]);

  const readSample = useCallback(
    async (sample: Sample) => {
      setPicture({ kind: "sample", id: sample.id });
      setReading(true);
      s.setPrice((key) => sample.prices[key] ?? null);
      try {
        await s.read(sample.picture);
        setReadError(null);
      } catch (e) {
        setReadError(errText(e));
      } finally {
        setReading(false);
        bump();
      }
    },
    [s],
  );

  const readOwn = async (file: File) => {
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setPicture(null);
      setReadError("That file is not a PNG or JPG.");
      return;
    }
    setReading(true);
    setReadError(null);
    try {
      const url = await fileToDataUrl(file);
      setPicture({ kind: "own", url, name: file.name });
      const reader = aiReader({ transport: proxyTransport(), prompt: buildPrompt(pack), categories: Object.keys(pack.categories) });
      const r = await readPicture(reader, url, 35_000);
      s.setPrice((key) => allPrices[key] ?? null);
      s.setParts(r.parts);
    } catch (e) {
      const m = errText(e);
      setReadError(/fetch|network|load failed/i.test(m) ? "The local reader is not running. Start it with npm run reader:server, then try again." : m);
    } finally {
      setReading(false);
      bump();
    }
  };

  useEffect(() => {
    const first = pack.samples[0];
    if (first) void readSample(first);
  }, [pack, readSample]);

  const act = (f: () => void) => {
    try {
      f();
      setError(null);
    } catch (e) {
      setError(errText(e));
    }
    bump();
  };

  const parts = s.parts();
  let plan: Plan | null = null;
  let planError: string | null = null;
  try {
    plan = s.plan();
  } catch (e) {
    planError = errText(e);
  }
  const fmt = pack.objective.format;
  const settings = s.settings;
  const held = parts.filter((p) => p.needsConfirm);
  const go = (n: number) => setStep(Math.max(0, Math.min(4, n)));

  return (
    <div className="shell">
      <div className="glow" aria-hidden />
      <div className="numeral" aria-hidden>
        {step + 1}
      </div>
      <div className="frame">
        <header className="top">
          <div className="mark">
            <b>Ossuarium</b>
            <span>Playground · </span>
            <label>
              <span className="sr" style={{ position: "absolute", left: -9999 }}>
                Pack
              </span>
              <select value={pack.id} onChange={(e) => onPack(e.target.value)} aria-label="Pack">
                {PACKS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {labelOf(p)}
                  </option>
                ))}
              </select>
            </label>
            <span>pack</span>
          </div>
          <nav className="nav" aria-label="Steps">
            {STEPS.map((name, i) => (
              <button key={name} className={i === step ? "on" : ""} aria-current={i === step ? "step" : undefined} onClick={() => go(i)}>
                <i>{i + 1}</i>
                {name}
              </button>
            ))}
          </nav>
        </header>

        <main className="body">
          {step === 0 && (
            <PictureStep pack={pack} picture={picture} reading={reading} readError={readError} parts={parts} onSample={(x) => void readSample(x)} onFile={(f) => void readOwn(f)} />
          )}
          {step === 1 && (
            <PartsStep pack={pack} s={s} parts={parts} held={held} act={act} error={error ?? planError} />
          )}
          {step === 2 && (
            <SizeStep
              plan={plan}
              parts={parts}
              held={held}
              text={heightText}
              onText={(t) => {
                setHeightText(t);
                const n = Number(t);
                if (t.trim() !== "" && Number.isFinite(n) && n > 0) act(() => s.setSettings({ heightMm: n }));
              }}
              error={error ?? planError}
            />
          )}
          {step === 3 && (
            <SkillStep
              pack={pack}
              s={s}
              parts={parts}
              budgetText={budgetText}
              makesText={makesText}
              onBudget={(t) => {
                setBudgetText(t);
                const b = parseBudget(t);
                if (b !== "bad") act(() => s.setSettings({ budget: b }));
              }}
              onMakes={(t) => {
                setMakesText(t);
                const m = parseMakes(t);
                if (m !== "bad") act(() => s.setSettings({ maxMakes: m }));
              }}
              act={act}
            />
          )}
          {step === 4 && <PlanStep pack={pack} plan={plan} parts={parts} fmt={fmt} error={error ?? planError} settings={settings} />}
        </main>

        <footer className="bottom">
          <button className="back" disabled={step === 0} onClick={() => go(step - 1)}>
            ← Back
          </button>
          {step < 4 ? (
            <button className="go" disabled={step === 0 && (reading || parts.length === 0)} onClick={() => go(step + 1)}>
              {step === 3 ? "See your plan" : "Continue"} →
            </button>
          ) : (
            <CopyButton text={plan ? shoppingText(plan, fmt, labelOf(pack)) : ""} />
          )}
        </footer>
      </div>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <button className="go" disabled={!text} onClick={() => void copy()} aria-live="polite">
      {done ? "Copied" : "Copy shopping list"}
    </button>
  );
}

function Head({ eyebrow, title, lede, children }: { eyebrow: string; title: ReactNode; lede?: string; children?: ReactNode }) {
  return (
    <section>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lede && <p className="lede">{lede}</p>}
      {children}
    </section>
  );
}

// ---------- 1 Picture ----------

function PictureStep({
  pack,
  picture,
  reading,
  readError,
  parts,
  onSample,
  onFile,
}: {
  pack: Pack;
  picture: Picture;
  reading: boolean;
  readError: string | null;
  parts: Part[];
  onSample: (s: Sample) => void;
  onFile: (f: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files[0];
    if (f) onFile(f);
  };
  return (
    <>
      <Head eyebrow="Step 1 of 5" title="Add a picture of what you want to make." lede="We’ll list its parts and how sure we are about each one. You’ll check anything we’re unsure about in the next step.">
        <div className="notes">
          <p>Samples give the same result every time.</p>
          <p>Your own picture needs the local reader and a key.</p>
          <p>Prices come from the pack, not from the picture.</p>
        </div>
      </Head>
      <section>
        <button
          className={`drop${over ? " over" : ""}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          aria-label="Drop a picture here, or choose a file"
        >
          {readError ? (
            <span className="msg fail" role="alert">
              <em>Read failed</em>
              <small>{readError}</small>
              <small>Use a sample below.</small>
            </span>
          ) : reading ? (
            <span className="msg" role="status">
              <em>Reading…</em>
            </span>
          ) : picture?.kind === "own" ? (
            <img src={picture.url} alt={picture.name} />
          ) : (
            <span className="msg">
              <em>Drop a picture here</em>
              <small>PNG or JPG, or choose a file</small>
            </span>
          )}
        </button>
        <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        <p className="or">Or start with a sample</p>
        <div className="samples">
          {pack.samples.map((sm) => {
            const n = sm.reading.filter(lowSure).length;
            const on = picture?.kind === "sample" && picture.id === sm.id;
            return (
              <button key={sm.id} className={`sample${on ? " on" : ""}`} aria-pressed={on} onClick={() => onSample(sm)}>
                <span>{sm.name}</span>
                <small>
                  {sm.reading.length} parts{n ? `, ${n} to check` : ""}
                </small>
              </button>
            );
          })}
        </div>
        {picture?.kind === "own" && !readError && !reading && <p className="or">Read {parts.length} parts from {picture.name}.</p>}
      </section>
    </>
  );
}

// ---------- 2 Parts ----------

function PartsStep({ pack, s, parts, held, act, error }: { pack: Pack; s: Session; parts: Part[]; held: Part[]; act: (f: () => void) => void; error: string | null }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const cats = Object.entries(pack.categories);
  const [cat, setCat] = useState(cats[0]?.[0] ?? "");
  const [newName, setNewName] = useState("");
  const first = held[0];
  const parent = first ? parts.find((p) => p.id === first.parent) : undefined;
  const title = parts.length === 0 ? "No parts yet." : held.length ? `We found ${parts.length} parts. Please check ${held.length}.` : `We found ${parts.length} parts. All look sure.`;
  return (
    <>
      <Head eyebrow="Step 2 of 5" title={title} lede="Parts we’re less than 60% sure about aren’t priced until you confirm them. You can also rename, remove or add parts.">
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {first && (
          <div className="ask" role="group" aria-label={`Check ${first.label}`}>
            <p>
              {Math.round(first.confidence * 100)}% sure{parent ? ` · attached to the ${parent.label.toLowerCase()}` : ""}
              {held.length > 1 ? ` · 1 of ${held.length}` : ""}
            </p>
            {renaming ? (
              <form
                className="btns"
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = name.trim();
                  act(() => {
                    if (n) s.renamePart(first.id, n);
                    s.confirmPart(first.id);
                  });
                  setRenaming(false);
                }}
              >
                <input className="field" aria-label="New name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
                <button className="btn solid" type="submit">
                  Save name
                </button>
                <button className="btn plain" type="button" onClick={() => setRenaming(false)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h2>Is this a {first.label.toLowerCase()}?</h2>
                <div className="btns">
                  <button className="btn solid" onClick={() => act(() => s.confirmPart(first.id))}>
                    Yes, keep it
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      setName(first.label);
                      setRenaming(true);
                    }}
                  >
                    Rename it
                  </button>
                  <button className="btn plain" onClick={() => act(() => s.removePart(first.id))}>
                    Remove it
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </Head>
      <section>
        <div className="listhead">
          <span>Parts</span>
          <span>How sure</span>
        </div>
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {treeOrder(parts).map(({ part, depth }) => {
            const pct = Math.round(part.confidence * 100);
            const low = part.needsConfirm;
            return (
              <li key={part.id} className={`row${low ? " low" : ""}`}>
                <span className="name" style={{ "--d": depth } as CSSProperties}>
                  {part.label}
                  {part.copies > 1 && <small>×{part.copies}</small>}
                </span>
                <span className="cat">{pack.categories[part.category]?.label ?? part.category}</span>
                <span className="bar" role="img" aria-label={`${pct}% sure`}>
                  <i style={{ width: `${pct}%` }} />
                </span>
                <span className="pct">{pct}%</span>
                <button className="x" aria-label={`Remove ${part.label}`} onClick={() => act(() => s.removePart(part.id))}>
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
        <div className="listfoot">
          <button className="link" aria-expanded={adding} onClick={() => setAdding(!adding)}>
            + Add a part
          </button>
          <span>60% or more counts as sure</span>
        </div>
        {adding && (
          <form
            className="addform"
            onSubmit={(e) => {
              e.preventDefault();
              act(() => void s.addPart({ category: cat, label: newName.trim() || pack.categories[cat]?.label || cat, parent: parts[0]?.id ?? null }));
              setNewName("");
            }}
          >
            <select className="field" aria-label="Part type" value={cat} onChange={(e) => setCat(e.target.value)}>
              {cats.map(([id, c]) => (
                <option key={id} value={id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input className="field" aria-label="Part name" placeholder="Name (optional)" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <button className="btn solid" type="submit">
              Add
            </button>
          </form>
        )}
      </section>
    </>
  );
}

// ---------- 3 Size ----------

function SizeStep({ plan, parts, held, text, onText, error }: { plan: Plan | null; parts: Part[]; held: Part[]; text: string; onText: (t: string) => void; error: string | null }) {
  const W = 560;
  const H = 380;
  const model = plan && plan.model !== "model unavailable" ? plan.model : null;
  const boxes = useMemo(() => frontBoxes(model?.solids ?? [], W, H), [model]);
  const names = Object.fromEntries(parts.map((p) => [p.id, p.label]));
  const seen = new Set<string>();
  const bad = text.trim() === "" || !(Number(text) > 0);
  const top = 40;
  return (
    <>
      <Head eyebrow="Step 3 of 5" title="How tall should this be?" lede="Each part is drawn as a simple box. We use these sizes to work out materials. If the model can’t be built, you still get a price.">
        <label className="sizer">
          <input inputMode="numeric" aria-label="Height in millimetres" aria-invalid={bad} value={text} onChange={(e) => onText(e.target.value)} />
          <small>mm tall</small>
        </label>
        {bad && <p className="alert" role="alert">Type a height in millimetres, like 300.</p>}
        {error && !bad && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
      </Head>
      <section className="front">
        {boxes.length === 0 ? (
          <p className="caption">{plan?.model === "model unavailable" ? "The model can’t be built for this picture. You still get a price." : "Nothing to draw yet."}</p>
        ) : (
          <svg viewBox={`0 0 ${W + 140} ${H + top + 20}`} role="img" aria-label={`Front view, ${model?.heightMm} mm tall`}>
            {held.length > 0 && (
              <g>
                <rect className="q" x={W / 2 - 18} y={2} width={36} height={32} />
                <text className="q" x={W / 2} y={19}>
                  ?
                </text>
              </g>
            )}
            <g transform={`translate(0 ${top})`}>
              {boxes.map((b, i) => {
                const label = !seen.has(b.partId) ? names[b.partId] : undefined;
                seen.add(b.partId);
                return (
                  <g key={i}>
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} />
                    {label && b.w > 50 && b.h > 18 && (
                      <text x={b.x + b.w / 2} y={b.y + b.h / 2}>
                        {label}
                      </text>
                    )}
                  </g>
                );
              })}
              <line className="dim" x1={W + 40} x2={W + 40} y1={0} y2={H} />
              <text className="dimt" x={W + 54} y={H / 2}>
                {model?.heightMm} mm
              </text>
            </g>
          </svg>
        )}
        <p className="caption">Front view{held.length ? ` · ${held.map((p) => p.label.toLowerCase()).join(", ")} appears once you confirm it` : ""}</p>
      </section>
    </>
  );
}

// ---------- 4 Skill ----------

function SkillStep({
  pack,
  s,
  parts,
  budgetText,
  makesText,
  onBudget,
  onMakes,
  act,
}: {
  pack: Pack;
  s: Session;
  parts: Part[];
  budgetText: string;
  makesText: string;
  onBudget: (t: string) => void;
  onMakes: (t: string) => void;
  act: (f: () => void) => void;
}) {
  const own = new Set(s.settings.own ?? []);
  const [open, setOpen] = useState(false);
  const bBad = parseBudget(budgetText) === "bad";
  const mBad = parseMakes(makesText) === "bad";
  return (
    <>
      <Head eyebrow="Step 4 of 5" title="What’s your skill level?" lede="For each part we choose the cheapest option you can do. Options above your level stay listed with the skill they need.">
        <div className="settings">
          <label className="set">
            <span>Budget</span>
            <span className="v">
              <input type="text" inputMode="decimal" placeholder="No limit" value={budgetText} aria-invalid={bBad} onChange={(e) => onBudget(e.target.value)} />
              <small className={bBad ? "bad" : ""}>{bBad ? "Type dollars, like 24.50" : "0 means free options only"}</small>
            </span>
          </label>
          <label className="set">
            <span>Make at most</span>
            <span className="v">
              <input type="text" inputMode="numeric" placeholder="No limit" value={makesText} aria-invalid={mBad} onChange={(e) => onMakes(e.target.value)} />
              <small className={mBad ? "bad" : ""}>{mBad ? "Type a whole number" : "How many parts you’ll make yourself"}</small>
            </span>
          </label>
          <div className="set">
            <span>Already own</span>
            <button className="v" style={{ width: "100%", textAlign: "left" }} aria-expanded={open} onClick={() => setOpen(!open)}>
              <span>{own.size === 0 ? "Nothing yet" : `${own.size} part${own.size === 1 ? "" : "s"}`}</span>
              <small>Owned parts cost $0</small>
            </button>
            {open && (
              <div className="owns">
                {parts.map((p) => (
                  <label key={p.id}>
                    <input
                      type="checkbox"
                      checked={own.has(p.id)}
                      onChange={() => act(() => s.setSettings({ own: own.has(p.id) ? [...own].filter((x) => x !== p.id) : [...own, p.id] }))}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
      </Head>
      <section className="skills" role="radiogroup" aria-label="Skill level">
        {([1, 2, 3, 4, 5] as const).map((n) => {
          const on = s.settings.skill === n;
          const info = pack.skillScale[n];
          return (
            <button key={n} role="radio" aria-checked={on} className={`skill${on ? " on" : ""}`} onClick={() => act(() => s.setSettings({ skill: n }))}>
              <span className="n">{n}</span>
              <span className="t">
                <b>{info.label}</b>
                <small>{info.example}</small>
              </span>
              {on && <em>Selected</em>}
            </button>
          );
        })}
      </section>
    </>
  );
}

// ---------- 5 Plan ----------

function PlanStep({ pack, plan, parts, fmt, error, settings }: { pack: Pack; plan: Plan | null; parts: Part[]; fmt: (c: number) => string; error: string | null; settings: Settings }) {
  const names = Object.fromEntries(parts.map((p) => [p.id, p]));
  if (!plan)
    return (
      <Head eyebrow="Your plan" title="The engine could not plan this.">
        <p className="alert" role="alert">
          {error}
        </p>
      </Head>
    );
  const waiting = plan.parts.filter((r) => r.status === "needsConfirm").length;
  const blocked = plan.parts.filter((r) => r.status === "blocked").length;
  const heldParts = parts.filter((p) => p.needsConfirm);
  const unpricedParts = plan.parts.filter((r) => r.status === "unpriced" || r.status === "notFree").map((r) => names[r.partId]!).filter(Boolean);
  const owned = new Set(settings.own ?? []);
  const hints: string[] = [];
  if (waiting) hints.push(heldParts.length === 1 ? `Confirm the ${heldParts[0]!.label.toLowerCase()} to price it` : `Confirm the ${waiting} unsure parts to price them`);
  if (blocked || settings.skill < 5) hints.push("Raise your skill to see options to make");
  if (settings.budget !== undefined) hints.push("Clear the budget to see every option");
  if (owned.size === 0) hints.push("Mark parts you already own");
  const src = plan.shopping[0]?.price;
  return (
    <>
      <Head eyebrow="Your plan" title="">
        <p className="total" aria-live="polite">
          {fmt(plan.totalCents)}
        </p>
        <p className="verdict">{plan.verdict}</p>
        {error && <p className="alert" role="alert">{error}</p>}
        <div className="counters">
          <div>
            <small>Unpriced</small>
            <b>{plan.unpriced}</b>
          </div>
          <div className={waiting ? "hot" : ""}>
            <small>To confirm</small>
            <b>{waiting}</b>
          </div>
          <div className={blocked ? "hot" : ""}>
            <small>Above your skill</small>
            <b>{blocked}</b>
          </div>
          <div>
            <small>Shared</small>
            <b>{plan.sharedSavings > 0 ? `−${fmt(plan.sharedSavings)}` : fmt(0)}</b>
          </div>
        </div>
        <div className="hints">
          <small>Change your plan</small>
          {hints.map((h) => (
            <p key={h}>{h}</p>
          ))}
        </div>
      </Head>
      <section className="shop">
        <div className="listhead">
          <span>Shopping list</span>
          <span>{src ? `${src.kind === "seeded" ? "Seeded" : src.kind === "live" ? "Live" : "Replayed"} prices · ${niceDate(src.capturedAt)}` : "No prices yet"}</span>
        </div>
        {plan.shopping.map((l) => {
          const who = l.partIds.map((id) => names[id]).filter((p): p is Part => !!p);
          const what = who.map((p) => (p.copies > 1 ? `${p.label} ×${p.copies}` : p.label)).join(" and ");
          return (
            <div className="item" key={l.key}>
              <div>
                <a href={l.price.url} target="_blank" rel="noreferrer">
                  {l.label} ↗
                </a>
                <small>
                  {what}
                  {who.length > 1 || l.qty > 1 ? " · bought once" : ""}
                </small>
              </div>
              <span className="price">{fmt(l.cents)}</span>
            </div>
          );
        })}
        {heldParts.map((p) => (
          <div className="item hold" key={p.id}>
            <div>
              <a>{p.label}</a>
              <small>Not in the total until you confirm it</small>
            </div>
            <span className="price">—</span>
          </div>
        ))}
        {unpricedParts.map((p) => (
          <div className="item hold" key={p.id}>
            <div>
              <a>{p.label}</a>
              <small>No price found</small>
            </div>
            <span className="price">—</span>
          </div>
        ))}
        {plan.shopping.length === 0 && heldParts.length === 0 && unpricedParts.length === 0 && <p className="more">Nothing to buy.</p>}
        <div className="sum">
          <span>Total, {plan.unpriced} unpriced</span>
          <b>{fmt(plan.totalCents)}</b>
        </div>
        {plan.links.length > 0 && (
          <details className="more">
            <summary>Search links ({plan.links.length})</summary>
            {plan.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            ))}
          </details>
        )}
        <p className="src">{pack.name}</p>
      </section>
    </>
  );
}
