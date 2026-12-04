import { useEffect, useReducer } from "react";
import { fromHash, reduce, toHash, type Step } from "./flow";
import { Check } from "./screens/Check";
import { Draw } from "./screens/Draw";
import { Plan } from "./screens/Plan";
import { Print } from "./screens/Print";
import { copy } from "./theme";

const STEPS: { step: Step; label: string }[] = [
  { step: "draw", label: "Draw" },
  { step: "check", label: "Check" },
  { step: "plan", label: "Plan" },
  { step: "print", label: "Print" },
];

function Header({ step }: { step: Step }) {
  return (
    <header className="app-head no-print">
      <span className="brand">{copy.title}</span>
      <ol className="progress">
        {STEPS.map((s, i) => (
          <li key={s.step} aria-current={s.step === step ? "step" : undefined}>
            <span className="num">{i + 1}</span>
            {s.label}
          </li>
        ))}
      </ol>
    </header>
  );
}

export function App() {
  const [state, dispatch] = useReducer(reduce, window.location.hash, fromHash);
  const { flow, setup } = state;
  const hash = toHash(state);

  useEffect(() => {
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, [hash]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [flow.step]);

  return (
    <div className="app">
      <Header step={flow.step} />
      <main className="screen">
        {flow.step === "draw" && <Draw flow={flow} dispatch={dispatch} />}
        {flow.step === "check" && <Check flow={flow} dispatch={dispatch} />}
        {flow.step === "plan" && <Plan flow={flow} setup={setup} dispatch={dispatch} />}
        {flow.step === "print" && <Print flow={flow} setup={setup} dispatch={dispatch} />}
      </main>
    </div>
  );
}
