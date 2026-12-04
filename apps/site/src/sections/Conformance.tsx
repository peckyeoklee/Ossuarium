import { Command } from "../Code";
import { LAW_GROUPS, LAW_IDS, LAW_TEXT } from "../laws";
import { PROOF } from "../sources";

const exit = (text: string) => /exit status: (\d+)/.exec(text)?.[1] ?? "?";

export function Conformance() {
  return (
    <section id="conformance" className="conformance wrap" aria-labelledby="conformance-title">
      <header className="section-head section-head--side">
        <h2 id="conformance-title">Prove a pack works</h2>
        <p>
          The conformance suite runs the real engine over a pack's samples on a grid of skills, budgets and maxMakes, plus fast-check properties
          for the manual. Every law below is read from <code>core/conformance/laws.ts</code> when this page is built: {LAW_IDS.length} laws, plus a
          check that the samples include a part below 0.6 and one at or above it.
        </p>
      </header>

      <div className="conformance__run">
        <Command cmd="npm run conformance -- example" />
      </div>

      <div className="laws">
        {LAW_GROUPS.map((g) => (
          <div key={g.key} className={`laws__group laws__group--${g.key}`}>
            <h3>{g.title}</h3>
            <ul>
              {g.ids.map((id) => (
                <li key={id}>
                  <code>{id}</code>
                  <span>{LAW_TEXT[id] ?? ""}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="proof">
        <div className="proof__intro">
          <h3>Red, then green</h3>
          <p>
            Recorded in <code>{PROOF.path}</code>. A copy of the Paper Haunt pack had its body shape made too narrow for the limbs. <code>definePack</code>{" "}
            accepted it; the conformance law <code>law-touches-parent-no-centre-inside</code> caught the floating parts. Restoring the shape turned
            it green, with no change to core.
          </p>
        </div>
        <figure className="term term--red">
          <figcaption>
            <span className="term__dot" aria-hidden="true" />
            Broken copy <span className="term__exit">exit {exit(PROOF.red)}</span>
          </figcaption>
          <pre tabIndex={0} aria-label="Output of the failing run">
            {PROOF.red.replace(/^## RED: broken copy\n/, "")}
          </pre>
        </figure>
        <figure className="term term--green">
          <figcaption>
            <span className="term__dot" aria-hidden="true" />
            Shape restored <span className="term__exit">exit {exit(PROOF.green)}</span>
          </figcaption>
          <pre tabIndex={0} aria-label="Output of the passing run">
            {PROOF.green.replace(/^## GREEN: [^\n]*\n/, "")}
          </pre>
        </figure>
      </div>
    </section>
  );
}
