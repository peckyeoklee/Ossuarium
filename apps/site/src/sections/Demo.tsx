import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { CONFIRM_BELOW, type Part, type Plan, type Session, type Skill } from "skeleton-key";
import { Button, HowBadge, IsoDiagram, ManualView, PhotoPicker, money } from "skeleton-key/ui";
import { DEFAULT_SKILL, pack, sampleById, sessionFor } from "../engine";
import { PICTURES } from "../pictures";

const SAMPLES = pack.samples.map((s) => ({ id: s.id, label: s.name, src: PICTURES[s.id]?.src ?? "", alt: PICTURES[s.id]?.alt ?? s.name }));
const SKILLS: Skill[] = [1, 2, 3, 4, 5];
const STEP_MS = 1400;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface DemoHandle {
  /** reads the selected picture again and plays the manual from step 1. */
  start(): void;
}

type Phase = "reading" | "done";

export const Demo = forwardRef<DemoHandle>(function Demo(_props, ref) {
  const [sampleId, setSampleId] = useState(SAMPLES[0]!.id);
  const [skill, setSkill] = useState<Skill>(DEFAULT_SKILL);
  const [phase, setPhase] = useState<Phase>("done");
  const [parts, setParts] = useState<Part[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [shown, setShown] = useState(0); // parts revealed so far
  const [step, setStep] = useState(0); // 0-based index into plan.manual.steps
  const [playing, setPlaying] = useState(false);
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const [manualOpen, setManualOpen] = useState(false);
  const session = useRef<Session | null>(null);
  const run = useRef(0);
  const root = useRef<HTMLElement>(null);

  const replan = useCallback(() => {
    const s = session.current;
    if (!s) return;
    setParts(s.parts());
    setPlan(s.plan());
  }, []);

  const read = useCallback(async (id: string, level: Skill, animate: boolean) => {
    const mine = ++run.current;
    const s = sessionFor(id, level);
    session.current = s;
    setConfirmed(new Set());
    setPlaying(false);
    setStep(0);
    if (animate) {
      setPhase("reading");
      setShown(0);
      await wait(550);
    }
    await s.read(sampleById(id).picture);
    if (mine !== run.current) return;
    const ps = s.parts();
    setParts(ps);
    setPlan(s.plan());
    setPhase("done");
    if (!animate) return setShown(ps.length);
    for (let i = 1; i <= ps.length; i++) {
      setShown(i);
      await wait(90);
      if (mine !== run.current) return;
    }
    setPlaying(true);
  }, []);

  // First paint: the first sample is already read, so the demo never shows an empty frame.
  useEffect(() => {
    void read(SAMPLES[0]!.id, DEFAULT_SKILL, false);
  }, [read]);

  // Play once, the first time the demo scrolls into view (not with reduced motion).
  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion() || typeof IntersectionObserver === "undefined") return;
    let fired = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (fired || !entries.some((e) => e.isIntersecting)) return;
        fired = true;
        io.disconnect();
        setStep(0);
        setPlaying(true);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const steps = plan?.manual.steps ?? [];
  const total = steps.length;
  const at = Math.min(step, Math.max(total - 1, 0));
  const current = steps[at];

  useEffect(() => {
    if (!playing) return;
    if (at >= total - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setStep((n) => n + 1), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, at, total]);

  useImperativeHandle(ref, () => ({ start: () => void read(sampleId, skill, !reducedMotion()) }), [read, sampleId, skill]);

  const pick = (id: string) => {
    setSampleId(id);
    void read(id, skill, !reducedMotion());
  };
  const changeSkill = (level: Skill) => {
    setSkill(level);
    session.current?.setSettings({ skill: level });
    replan();
  };
  const confirm = (id: string) => {
    session.current?.confirmPart(id);
    setConfirmed((c) => new Set(c).add(id));
    const s = session.current;
    if (!s) return;
    const next = s.plan();
    setParts(s.parts());
    setPlan(next);
    setPlaying(false);
    const idx = next.manual.steps.findIndex((x) => x.partIds.includes(id));
    if (idx >= 0) setStep(idx);
  };
  const go = (n: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(total - 1, n)));
  };

  const held = parts.filter((p) => p.needsConfirm).length;
  const sample = sampleById(sampleId);
  const name = (id: string) => parts.find((p) => p.id === id)?.label ?? id;

  return (
    <section id="demo" ref={root} className="demo band" aria-labelledby="demo-title" tabIndex={-1}>
      <div className="wrap">
        <header className="section-head">
          <h2 id="demo-title">Try it on a birdhouse</h2>
          <p>
            This is the real engine running in your browser on <code>packs/example</code>. The picture's reading was recorded once, so no model is
            called and the result is the same every time.
          </p>
        </header>

        <div className="demo__grid">
          <div className="demo__input">
            <PhotoPicker samples={SAMPLES} selected={sampleId} onSample={pick} label="1. Pick a picture" />

            <div className="demo__parts" aria-busy={phase === "reading"}>
              <div className="demo__subhead">
                <h3>2. Check the parts</h3>
                <span className="demo__status" role="status">
                  {phase === "reading" ? "Reading the picture…" : held > 0 ? `${held} to confirm` : "All parts counted"}
                </span>
              </div>
              <p className="demo__hint">Parts under {CONFIRM_BELOW.toFixed(1)} confidence wait for you. Exactly {CONFIRM_BELOW.toFixed(1)} passes.</p>
              <ul className="parts">
                {parts.slice(0, phase === "reading" ? 0 : shown).map((p) => {
                  const waiting = p.needsConfirm;
                  const was = confirmed.has(p.id);
                  return (
                    <li key={`${sampleId}-${p.id}`} className={`part${waiting ? " part--waiting" : ""}`}>
                      <span className="part__name">
                        {waiting && (
                          <span className="part__q" aria-hidden="true">
                            ?
                          </span>
                        )}
                        {p.label}
                        {p.copies > 1 && <span className="part__copies">×{p.copies}</span>}
                      </span>
                      <span className="part__conf" aria-label={`confidence ${p.confidence.toFixed(2)}`}>
                        <span className="meter" aria-hidden="true">
                          <span style={{ width: `${Math.round(p.confidence * 100)}%` }} />
                        </span>
                        <span className="part__num">{p.confidence.toFixed(2)}</span>
                      </span>
                      <span className="part__act">
                        {waiting ? (
                          <button type="button" className="confirm" onClick={() => confirm(p.id)} aria-label={`Confirm ${p.label}`}>
                            Confirm
                          </button>
                        ) : (
                          <span className="part__ok">{was ? "Confirmed" : "Counted"}</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <fieldset className="skill">
              <legend>3. Your skill</legend>
              <div className="skill__row">
                {SKILLS.map((level) => (
                  <label key={level} className="skill__opt">
                    <input type="radio" name="skill" value={level} checked={skill === level} onChange={() => changeSkill(level)} />
                    <span>{level}</span>
                  </label>
                ))}
              </div>
              <p className="skill__label">
                {pack.skillScale[skill].label}, for example “{pack.skillScale[skill].example}”.
              </p>
            </fieldset>

            {plan && (
              <dl className="verdict">
                <div>
                  <dt>Total</dt>
                  <dd className="verdict__total">{money(plan.totalCents)}</dd>
                </div>
                <div>
                  <dt>Verdict</dt>
                  <dd>{plan.verdict}</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="demo__output">
            <div className="player" role="group" aria-label={`Manual for ${sample.name}`}>
              <div className="player__head">
                <p className="player__count" aria-live="polite">
                  {phase === "reading" ? "Reading…" : total ? `Step ${at + 1} of ${total}` : "No steps yet"}
                </p>
                {current && <HowBadge how={current.how} />}
              </div>
              <div className="player__art">
                {current && phase === "done" ? (
                  <IsoDiagram
                    key={`${sampleId}-${current.n}`}
                    solids={current.scene.solids}
                    highlight={current.scene.highlight}
                    explode={current.scene.explode}
                    title={current.onto ? `Step ${current.n}: ${current.partIds.map(name).join(", ")} attach to ${name(current.onto)}` : `Step ${current.n}: ${current.title}`}
                  />
                ) : (
                  <p className="player__wait">Reading the picture…</p>
                )}
                {current && phase === "done" && (
                  <span className="player__n" aria-hidden="true">
                    {current.n}
                  </span>
                )}
              </div>
              {current && phase === "done" && (
                <div className="player__text">
                  <h3>{current.title}</h3>
                  <p>{current.text}</p>
                  {current.tips.length > 0 && <p className="player__tip">{current.tips[0]}</p>}
                </div>
              )}
              <div className="player__controls">
                <Button variant="quiet" size="sm" onClick={() => go(at - 1)} disabled={at === 0 || phase !== "done"} aria-label="Previous step">
                  ← Back
                </Button>
                <ol className="dots" aria-label="Steps">
                  {steps.map((s, i) => (
                    <li key={s.n}>
                      <button type="button" className="dot" aria-current={i === at ? "step" : undefined} aria-label={`Step ${s.n}: ${s.title}`} onClick={() => go(i)} />
                    </li>
                  ))}
                </ol>
                {at >= total - 1 ? (
                  <Button variant="ghost" size="sm" onClick={() => {
                      setStep(0);
                      setPlaying(true);
                    }} disabled={phase !== "done" || total < 2}>
                    Replay
                  </Button>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => go(at + 1)} disabled={phase !== "done"} aria-label="Next step">
                    Next →
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {plan && (
          <div className="demo__manual">
            <div className="demo__manual-head">
              <div>
                <h3 className="demo__manual-title">The full manual</h3>
                <p className="demo__manual-lede">
                  What the engine returns as <code>plan.manual</code>, drawn by <code>ManualView</code> from <code>skeleton-key/ui</code>: a
                  cover, In the box with every price, and all {plan.manual.steps.length} steps. It prints on A4 or Letter.
                </p>
              </div>
              <Button variant="ghost" onClick={() => setManualOpen((o) => !o)} aria-expanded={manualOpen} aria-controls="demo-manual">
                {manualOpen ? "Hide the manual" : "Open the full manual"}
              </Button>
            </div>
            <div id="demo-manual" hidden={!manualOpen}>
              {manualOpen && phase === "done" && <ManualView manual={{ ...plan.manual, title: sample.name }} accent="bone" />}
            </div>
          </div>
        )}
      </div>
    </section>
  );
});
