import { useEffect, useReducer } from "react";
import { Stepper } from "../../../ui/Stepper";
import { fromHash, reduce, toHash, type Step } from "./flow";
import { Check } from "./screens/Check";
import { Draw } from "./screens/Draw";
import { Make } from "./screens/Make";
import { copy } from "./theme";

const STEPS: Step[] = ["draw", "check", "make"];
const NAMES = ["Choose", "Check the parts", "Print and build"];

export function App() {
  const [state, dispatch] = useReducer(reduce, window.location.hash, fromHash);
  const { flow, setup } = state;
  const hash = toHash(state);

  useEffect(() => {
    if (window.location.hash !== hash) window.history.replaceState(null, "", hash);
  }, [hash]);

  useEffect(() => {
    // a link or the address bar changed the hash: open what it names
    const load = () => dispatch({ type: "load", hash: window.location.hash });
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [flow.step]);

  return (
    <div className="ph-app">
      <header className="ph-head sk-no-print">
        <div className="ph-head__in">
          <a
            className="ph-brand"
            href="#/draw"
            onClick={(e) => {
              e.preventDefault();
              dispatch({ type: "go", step: "draw" });
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ph-brand__mark">
              <path d="M4 20V9.5C4 5.4 7.6 3 12 3s8 2.4 8 6.5V20l-2.7-2-2.6 2-2.7-2-2.6 2-2.7-2z" />
              <circle cx="9.3" cy="10" r="1.3" />
              <circle cx="14.7" cy="10" r="1.3" />
            </svg>
            {copy.title}
          </a>
          <Stepper className="ph-stepper" steps={NAMES} current={STEPS.indexOf(flow.step)} onSelect={(i) => dispatch({ type: "go", step: STEPS[i]! })} label="Progress" />
        </div>
      </header>
      <main className="ph-main">
        {flow.step === "draw" && <Draw flow={flow} dispatch={dispatch} />}
        {flow.step === "check" && <Check flow={flow} dispatch={dispatch} />}
        {flow.step === "make" && <Make flow={flow} setup={setup} dispatch={dispatch} />}
      </main>
      <footer className="ph-foot sk-no-print">
        <p>{copy.privacy}</p>
        <p>Paper Haunt runs on <a className="ph-foot__link" href="../">Skeleton Key</a>: the engine is generic, and everything about paper lives in one pack.</p>
      </footer>
    </div>
  );
}
