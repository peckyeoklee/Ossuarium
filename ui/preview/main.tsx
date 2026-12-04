import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Price } from "../../core/types";
import { ACCENTS, ACCENT_SURFACE, Button, Card, HowBadge, IsoDiagram, ManualView, PhotoPicker, PriceInfo, Stage, Stepper, money, setAccent } from "../index";
import type { Accent } from "../index";
import { PREVIEW_MANUALS } from "../fixtures";
import { RISO_REFERENCE_ANCHORS, RisoReference } from "./riso-reference";
import { COMPOSITES, PRIMITIVE_CARDS } from "./primitives";
import { SAMPLES } from "./samples";
import "./preview.css";

const ACCENT_NAME: Record<Accent, string> = { bone: "Bone", candle: "Candle", pumpkin: "Pumpkin" };

const SWATCHES: { name: string; v: string; on?: string }[] = [
  { name: "bg", v: "--sk-bg" },
  { name: "surface", v: "--sk-surface" },
  { name: "surface-2", v: "--sk-surface-2" },
  { name: "line", v: "--sk-line" },
  { name: "dust", v: "--sk-dust", on: "--sk-bg" },
  { name: "bone", v: "--sk-bone", on: "--sk-bg" },
  { name: "accent", v: "--sk-accent", on: "--sk-accent-ink" },
  { name: "accent-strong", v: "--sk-accent-strong", on: "--sk-accent-ink" },
  { name: "paper", v: "--sk-paper", on: "--sk-ink" },
  { name: "ink", v: "--sk-ink" },
  { name: "art-old", v: "--sk-art-old", on: "--sk-ink" },
  { name: "danger", v: "--sk-danger", on: "--sk-bg" },
];

const TYPE: { name: string; v: string; family: string; sample: string }[] = [
  { name: "4xl · display", v: "--sk-text-4xl", family: "--sk-font-display", sample: "Picture in, manual out" },
  { name: "3xl · display", v: "--sk-text-3xl", family: "--sk-font-display", sample: "In the box" },
  { name: "2xl · body", v: "--sk-text-2xl", family: "--sk-font-body", sample: "Attach the 2 wings" },
  { name: "lg · body", v: "--sk-text-lg", family: "--sk-font-body", sample: "Glue one wing to each side of the body." },
  { name: "md · body", v: "--sk-text-md", family: "--sk-font-body", sample: "Every part, and how you get it: own, buy or make." },
  { name: "sm · mono", v: "--sk-text-sm", family: "--sk-font-mono", sample: "manual.steps[0].scene.solids" },
];

const example = (kind: Price["kind"], capturedAt: string): Price => ({
  cents: 349,
  currency: "USD",
  source: "UI preview fixture",
  url: "https://example.com/ui-fixture",
  capturedAt,
  kind,
});

const WIZARD = ["Picture", "Confirm parts", "Choose", "Manual"];

function App() {
  const [accent, setAccentState] = useState<Accent>("bone");
  const [step, setStep] = useState(1);
  const [sample, setSample] = useState<string | null>("bat");
  const [file, setFile] = useState<string | null>(null);
  const [model, setModel] = useState(true);
  const [manualId, setManualId] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("manual");
    return PREVIEW_MANUALS.some((m) => m.id === asked) ? asked! : "bat";
  });
  const shown = PREVIEW_MANUALS.find((m) => m.id === manualId) ?? PREVIEW_MANUALS[0]!;
  const manual = model ? shown.manual : { ...shown.manual, steps: shown.manual.steps.map((s) => ({ ...s, scene: { ...s.scene, solids: [] } })) };

  useEffect(() => setAccent(document.documentElement, accent), [accent]);

  return (
    <>
      <header className="pv-bar sk-no-print">
        <div className="pv-wrap pv-bar__inner">
          <p className="pv-mark">
            <span className="pv-mark__key" aria-hidden="true">⚷</span> Skeleton Key <span className="pv-mark__sub">Design system</span>
          </p>
          <div className="pv-accents" role="radiogroup" aria-label="Accent">
            {ACCENTS.map((a) => (
              <button key={a} type="button" role="radio" aria-checked={accent === a} data-accent={a} className="pv-accent" onClick={() => setAccentState(a)} title={ACCENT_SURFACE[a]}>
                <span className="pv-accent__dot" aria-hidden="true" />
                {ACCENT_NAME[a]}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main>
        <section className="pv-wrap pv-hero sk-no-print">
          <p className="pv-eyebrow">{ACCENT_SURFACE[accent]}</p>
          <h1>
            Picture in, <span className="pv-nowrap">flat-pack</span> manual out.
          </h1>
          <p className="pv-lead">
            One crypt-dark base and one accent per surface. These tokens and components are shared by the library page, Closet Necromancer and Paper Haunt.
          </p>
          <div className="pv-row">
            <Button size="lg" href="#manual">See the manual</Button>
            <Button size="lg" variant="ghost" href="#components">Components</Button>
          </div>
        </section>

        <section className="pv-wrap pv-section sk-no-print" aria-labelledby="tokens">
          <h2 id="tokens">Tokens</h2>
          <ul className="pv-swatches">
            {SWATCHES.map((s) => (
              <li key={s.name}>
                <span className="pv-swatch" style={{ background: `var(${s.v})`, color: s.on ? `var(${s.on})` : "var(--sk-bone)" }}>
                  Aa
                </span>
                <code>{s.v}</code>
              </li>
            ))}
          </ul>
          <div className="pv-grid2">
            <Card title="Type scale" eyebrow="Fraunces, Instrument Sans, JetBrains Mono for code">
              <ul className="pv-type">
                {TYPE.map((t) => (
                  <li key={t.name}>
                    <code>{t.name}</code>
                    <span style={{ fontSize: `var(${t.v})`, fontFamily: `var(${t.family})` }}>{t.sample}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card title="Space and radius">
              <ul className="pv-space">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <li key={n}>
                    <code>{n}</code>
                    <span style={{ width: `var(--sk-space-${n})` }} />
                  </li>
                ))}
              </ul>
              <div className="pv-radii">
                {["sm", "md", "lg", "pill"].map((r) => (
                  <span key={r} style={{ borderRadius: `var(--sk-radius-${r})` }}>
                    {r}
                  </span>
                ))}
              </div>
            </Card>
          </div>
        </section>

        <section className="pv-wrap pv-section sk-no-print" aria-labelledby="components">
          <h2 id="components">Components</h2>
          <div className="pv-grid2">
            <Card title="Button">
              <div className="pv-row">
                <Button>Make my manual</Button>
                <Button variant="ghost">Try a sample</Button>
                <Button variant="quiet">Skip</Button>
              </div>
              <div className="pv-row">
                <Button size="sm">Small</Button>
                <Button size="md">Medium</Button>
                <Button size="lg">Large</Button>
              </div>
              <div className="pv-row">
                <Button disabled>Disabled</Button>
                <Button variant="ghost" href="https://example.com/ui-fixture" target="_blank" rel="noopener noreferrer" icon="↗">
                  As a link
                </Button>
              </div>
            </Card>

            <Card title="Stepper">
              <Stepper steps={WIZARD} current={step} onSelect={setStep} label="Manual wizard" />
              <div className="pv-row pv-row--end">
                <Button variant="ghost" size="sm" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}>
                  Back
                </Button>
                <Button size="sm" disabled={step === WIZARD.length - 1} onClick={() => setStep((s) => Math.min(WIZARD.length - 1, s + 1))}>
                  Next
                </Button>
              </div>
            </Card>

            <Card title="Card" tone="accent" actions={<Button size="sm" variant="ghost">Action</Button>}>
              <p>Cards group one idea. Plain has no border or shadow, raised lifts one card, accent marks the one thing to look at first.</p>
              <div className="pv-cards">
                <Card tone="plain" title="Plain" />
                <Card tone="raised" title="Raised" />
              </div>
            </Card>

            <Card title="Price details">
              <p className="pv-note">Example values for the three kinds of price; none is a real shop price.</p>
              <ul className="pv-prices">
                <li>
                  <span>Live</span>
                  <b>{money(349)}</b>
                  <PriceInfo price={example("live", "2026-12-04T14:02:00Z")} label="the live example" />
                </li>
                <li>
                  <span>Example price</span>
                  <b>{money(349)}</b>
                  <PriceInfo price={example("seeded", "2026-12-01")} label="the hand-copied example" />
                </li>
                <li>
                  <span>Recorded</span>
                  <b>{money(349)}</b>
                  <PriceInfo price={example("replayed", "2026-11-28")} label="the recorded example" />
                </li>
              </ul>
              <div className="pv-paper">
                <HowBadge how="own" />
                <HowBadge how="buy" />
                <HowBadge how="make" />
                <HowBadge how="missing" />
              </div>
            </Card>
          </div>

          <Card className="pv-picker" title="PhotoPicker">
            <PhotoPicker
              samples={SAMPLES}
              selected={sample}
              onSample={(id) => {
                setSample(id);
                setFile(null);
              }}
              onFile={(f) => {
                setSample("upload");
                setFile(f.name);
              }}
              label="What do you want to make?"
            />
            <p className="pv-note" aria-live="polite">
              {sample === "upload" ? `Chosen: your picture "${file ?? ""}" (it stays in this browser).` : `Chosen sample: ${SAMPLES.find((s) => s.id === sample)?.label ?? "none"}.`}
            </p>
          </Card>
        </section>

        <section id="stage" className="pv-wrap pv-section sk-no-print" aria-labelledby="stage-h">
          <h2 id="stage-h">Stage</h2>
          <Stage
            label="Paper-sculpt box monster with two horns"
            model={{ svg: <RisoReference /> }}
            items={[
              { id: "horn-left", n: 1, name: "Left horn", sub: "Paper cone", anchor: RISO_REFERENCE_ANCHORS["horn-left"] },
              { id: "body", n: 2, name: "Body", sub: "Box", anchor: RISO_REFERENCE_ANCHORS["body"] },
              { id: "horn-right", n: 3, name: "Right horn", sub: "Paper cone", anchor: RISO_REFERENCE_ANCHORS["horn-right"], removed: true },
            ]}
          />
        </section>

        <section id="primitives" className="pv-wrap pv-section sk-no-print" aria-labelledby="primitives-h">
          <h2 id="primitives-h">Primitives</h2>
          <p className="pv-note pv-prims__lead">Every shape a pack can ask for, drawn inside its bounding box. Left: an earlier part. Right: the new part.</p>
          <ul className="pv-prims">
            {PRIMITIVE_CARDS.map((c) => (
              <li key={c.id} className="pv-prim" data-prim={c.id}>
                <div className="pv-prim__art">
                  <IsoDiagram solids={c.solids} highlight={[]} title={`${c.label}, ${c.note}, as an earlier part`} />
                  <IsoDiagram solids={c.solids} highlight={[c.solids[0]!.partId]} title={`${c.label}, ${c.note}, as the new part`} />
                </div>
                <p className="pv-prim__name">
                  {c.label} <span>{c.note}</span>
                </p>
              </li>
            ))}
          </ul>
          <ul className="pv-prims pv-prims--wide">
            {COMPOSITES.map((c) => (
              <li key={c.id} className="pv-prim" data-prim={c.id}>
                <div className="pv-prim__art pv-prim__art--one">
                  <IsoDiagram solids={c.solids} highlight={c.highlight} explode={c.explode} title={c.label} />
                </div>
                <p className="pv-prim__name">{c.label}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="manual" className="pv-section pv-manual" aria-label="Manual preview">
          <div className="pv-wrap pv-manual__head sk-no-print">
            <h2>ManualView</h2>
            <p className="pv-note pv-manual__lead">Each manual below is the engine’s real output for a sample of a small preview pack, with demo prices.</p>
            <div className="pv-manual__controls">
              <div className="pv-switch" role="radiogroup" aria-label="Manual">
                {PREVIEW_MANUALS.map((m) => (
                  <button key={m.id} type="button" role="radio" aria-checked={m.id === shown.id} data-manual={m.id} className="pv-switch__opt" onClick={() => setManualId(m.id)}>
                    {m.label}
                  </button>
                ))}
              </div>
              <label className="pv-check">
                <input type="checkbox" checked={model} onChange={(e) => setModel(e.currentTarget.checked)} />
                Show diagrams
              </label>
            </div>
          </div>
          <div className="pv-wrap">
            <ManualView key={shown.id} manual={manual} accent={accent} />
          </div>
        </section>
      </main>
      <footer className="pv-wrap pv-foot sk-no-print">
        <p>Demo data: the four manuals and their prices come from a UI preview pack, not real listings.</p>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
