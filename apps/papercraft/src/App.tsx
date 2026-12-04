import { useEffect, useReducer } from "react";
import { AppHeader, StepRow } from "../../../ui/shell";
import { fromHash, reduce, toHash, type Step } from "./flow";
import { Check } from "./screens/Check";
import { Draw } from "./screens/Draw";
import { Make } from "./screens/Make";
import { copy } from "./theme";

const STEPS: Step[] = ["draw", "check", "make"];
const NAMES = ["Choose", "Check the parts", "Print and build"];
const LINKS = { costume: "../costume/", papercraft: "./" };

export function App() {
  const [state, dispatch] = useReducer(reduce, window.location.hash, fromHash);
  const { flow, setup } = state;
  const hash = toHash(state);

  useEffect(() => {
    if (window.location.hash !== hash)
      window.history.replaceState(null, "", hash);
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
    <div className="sk-shell ph-app">
      <div className="sk-no-print">
        <AppHeader
          appName={copy.title!}
          current="papercraft"
          links={LINKS}
          home="../"
        />
        <StepRow
          steps={NAMES}
          current={STEPS.indexOf(flow.step)}
          onSelect={(i) => dispatch({ type: "go", step: STEPS[i]! })}
          label="Progress"
        />
      </div>
      <main className="ph-main">
        {flow.step === "draw" && <Draw flow={flow} dispatch={dispatch} />}
        {flow.step === "check" && <Check flow={flow} dispatch={dispatch} />}
        {flow.step === "make" && (
          <Make flow={flow} setup={setup} dispatch={dispatch} />
        )}
      </main>
      <footer className="ph-foot sk-no-print">
        <p>{copy.privacy}</p>
        <p>
          Paper Haunt runs on{" "}
          <a className="ph-foot__link" href="../">
            Skeleton Key
          </a>
          : the engine is generic, and everything about paper lives in one pack.
        </p>
      </footer>
    </div>
  );
}
