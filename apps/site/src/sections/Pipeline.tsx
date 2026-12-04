// The 8 pipeline steps, with what the engine does and which part of the pack it calls.
const STEPS: { name: string; does: string; hook: string }[] = [
  { name: "Read", does: "An injected reader turns the picture into parts, each with a confidence from 0 to 1.", hook: "reader(picture)" },
  { name: "Confirm", does: "Parts below 0.6 wait for the user. They can also add, remove and rename parts.", hook: "session.confirmPart(id)" },
  { name: "Model", does: "The part tree and the pack's shape priors become a low-poly model in millimetres.", hook: "shapes, realise" },
  { name: "Enumerate", does: "The pack lists every way to get each part. Prices are injected, never fetched.", hook: "options(part, ctx)" },
  { name: "Decide", does: "Per part, the best option within the user's skill, budget and maxMakes.", hook: "objective, judge" },
  { name: "Assemble", does: "A shopping list with each shared material counted once, plus totals and links.", hook: "recipes, links" },
  { name: "Instruct", does: "The plan and the model become a manual: In the box, then numbered steps with drawings.", hook: "instruct(part, chosen, ctx)" },
  { name: "Verdict", does: "The pack's one-line answer about the whole plan.", hook: "verdict(plan)" },
];

export function Pipeline() {
  return (
    <section id="pipeline" className="pipeline wrap" aria-labelledby="pipeline-title">
      <header className="section-head section-head--side">
        <h2 id="pipeline-title">How a picture becomes a manual</h2>
        <p>
          Every pack goes through the same 8 steps. Core owns the data shape and the rules of each one. Beside each step is the pack field it
          calls, or for Confirm, the session method an app calls.
        </p>
      </header>
      <ol className="pipeline__list">
        {STEPS.map((s, i) => (
          <li key={s.name} className="pipeline__item">
            <span className="pipeline__n" aria-hidden="true">
              {i + 1}
            </span>
            <div className="pipeline__body">
              <h3>{s.name}</h3>
              <p>{s.does}</p>
            </div>
            <code className="pipeline__hook">{s.hook}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}

export const PIPELINE_NAMES = STEPS.map((s) => s.name);
