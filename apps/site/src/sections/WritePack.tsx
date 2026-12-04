import { useId, useRef, useState, type KeyboardEvent } from "react";
import { CodeBlock, Command } from "../Code";
import { PACK_FILES, MINIMAL } from "../sources";

export function WritePack() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const file = PACK_FILES[active]!;

  const onKey = (e: KeyboardEvent) => {
    const n = PACK_FILES.length;
    const next = e.key === "ArrowRight" ? (active + 1) % n : e.key === "ArrowLeft" ? (active - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="write-a-pack" className="writepack wrap" aria-labelledby="writepack-title">
      <header className="section-head section-head--side">
        <h2 id="writepack-title">Write a pack in ~50 lines</h2>
        <p>
          A pack is domain knowledge and nothing else: its part categories, a shape for each, a skill scale, the ways to get each part, a
          one-line verdict and a sample. The engine does the rest. The smallest complete pack, a foam yard gravestone, is {MINIMAL.lines} lines
          and passes the same conformance laws as every other pack.
        </p>
      </header>

      <div className="writepack__grid">
        <div className="writepack__notes">
          <ol className="recipe">
            <li>
              <strong>categories</strong> with the kinds each allows: <code>purchase</code>, <code>recipe</code> or <code>free</code>.
            </li>
            <li>
              <strong>shapes</strong>: a bounding box per category, with an optional primitive and an anchor on its parent.
            </li>
            <li>
              <strong>skillScale</strong>: levels 1 to 5, each with a label and an example.
            </li>
            <li>
              <strong>options(part, ctx)</strong>: prices come from <code>ctx.price(key)</code>, and every price carries its source and date.
            </li>
            <li>
              <strong>verdict(plan)</strong> and at least 1 <strong>sample</strong> with a recorded reading.
            </li>
          </ol>
          <p className="writepack__cmd-label">Copy the example pack and run its laws:</p>
          <Command cmd="npm run new-pack lantern" />
          <p className="writepack__small">
            The script checks the id, copies <code>packs/example</code> to <code>packs/lantern</code> and runs <code>npm run conformance -- lantern</code>.
            Expect a day of work to turn the copy into a real domain.
          </p>
        </div>

        <div className="writepack__code">
          <div className="tabs" role="tablist" aria-label="Pack files" onKeyDown={onKey}>
            {PACK_FILES.map((f, i) => (
              <button
                key={f.path}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${i}`}
                aria-selected={i === active}
                aria-controls={`${base}-panel`}
                tabIndex={i === active ? 0 : -1}
                className="tab"
                onClick={() => setActive(i)}
              >
                {f.tab}
                {i === 0 && <span className="tab__meta">{f.lines} lines</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`${base}-panel`} aria-labelledby={`${base}-tab-${active}`}>
            <CodeBlock source={file.source} file={file.path} note={`${file.lines} lines`} maxHeight={560} />
          </div>
        </div>
      </div>
    </section>
  );
}
