export interface StepperProps {
  /** step names, in order. */
  steps: readonly string[];
  /** 0-based index of the current step. */
  current: number;
  /** when given, steps before the current one become buttons that go back to them. */
  onSelect?: (index: number) => void;
  /** accessible name of the progress list. */
  label?: string;
  className?: string;
}

/** Numbered wizard progress. On narrow screens only the current step's name shows, with "Step n of m". */
export function Stepper({ steps, current, onSelect, label = "Progress", className }: StepperProps) {
  const at = Math.min(Math.max(current, 0), Math.max(steps.length - 1, 0));
  return (
    <nav className={["sk-stepper", className].filter(Boolean).join(" ")} aria-label={label}>
      <p className="sk-stepper__summary" aria-hidden="true">
        Step {at + 1} of {steps.length}
        {steps[at] ? <span>: {steps[at]}</span> : null}
      </p>
      <ol className="sk-stepper__list" style={{ ["--sk-steps" as string]: steps.length }}>
        {steps.map((name, i) => {
          const state = i < at ? "done" : i === at ? "current" : "todo";
          const inner = (
            <>
              <span className="sk-stepper__dot" aria-hidden="true">
                {state === "done" ? "✓" : i + 1}
              </span>
              <span className="sk-stepper__name">
                <span className="sk-visually-hidden">
                  Step {i + 1}
                  {state === "done" ? ", done" : state === "current" ? ", current" : ""}:{" "}
                </span>
                {name}
              </span>
            </>
          );
          return (
            <li key={`${i}-${name}`} className={`sk-stepper__item sk-stepper__item--${state}`} aria-current={state === "current" ? "step" : undefined}>
              {state === "done" && onSelect ? (
                <button type="button" className="sk-stepper__hit" onClick={() => onSelect(i)}>
                  {inner}
                </button>
              ) : (
                <span className="sk-stepper__hit">{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
