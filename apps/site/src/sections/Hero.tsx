import { useMemo } from "react";
import { Button, IsoDiagram } from "skeleton-key/ui";
import { Command } from "../Code";
import { confirmedPlan, sampleById } from "../engine";

const HERO_SAMPLE = "birdhouse-full";

export function Hero({ onTry }: { onTry: () => void }) {
  const manual = useMemo(() => confirmedPlan(HERO_SAMPLE).manual, []);
  // core titles a manual after its root part ("Base board"); the page names the whole object instead
  const title = sampleById(HERO_SAMPLE).name;
  const last = manual.steps[manual.steps.length - 1];
  const strip = manual.steps.slice(1, 4);
  return (
    <section className="hero wrap" aria-labelledby="hero-title">
      <div className="hero__text">
        <h1 id="hero-title" className="hero__title">
          Turn a picture of anything into a <span className="nowrap">flat-pack</span> manual.
        </h1>
        <p className="hero__lede">
          Skeleton Key reads a picture into parts, works out how you get each one (you own it, buy it or make it) and writes the numbered steps
          to put it together, with a drawing for every step. The engine is generic. A small pack of TypeScript brings the domain.
        </p>
        <div className="hero__actions">
          <Button variant="primary" size="lg" href="#demo" onClick={(e) => {
              e.preventDefault();
              onTry();
            }}>
            Try it
          </Button>
          <Button variant="ghost" size="lg" href="#api">
            Read the docs
          </Button>
        </div>
        <div className="hero__cmd">
          <p>Start a pack from the example:</p>
          <Command cmd="npm run new-pack lantern" />
        </div>
      </div>

      <figure className="hero__sheet">
        <div className="sheet">
          <div className="sheet__head">
            <span className="sheet__kicker">Flat-pack manual</span>
            <span className="sheet__title">{title}</span>
          </div>
          {last && <IsoDiagram variant="hero" solids={last.scene.solids} title={`The finished ${title.toLowerCase()}, drawn by the engine`} className="sheet__art" />}
          <ol className="sheet__strip" aria-label="The first steps">
            {strip.map((s) => (
              <li key={s.n}>
                <span className="sheet__n" aria-hidden="true">
                  {s.n}
                </span>
                <IsoDiagram solids={s.scene.solids} highlight={s.scene.highlight} explode={s.scene.explode} title={`Step ${s.n}: ${s.title}`} />
                <span className="sheet__step">{s.title}</span>
              </li>
            ))}
          </ol>
        </div>
        <figcaption>
          Real output: the engine's manual for the birdhouse sample in <code>packs/example</code>, rendered in your browser.
        </figcaption>
      </figure>
    </section>
  );
}
