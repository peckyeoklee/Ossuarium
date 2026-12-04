import { IsoDiagram } from "../../../../ui/index";
import pack from "../../../../packs/costume";
import { solve } from "../manual";

/** One real step from a sample's manual, worked out by the engine on load: what the wearer gets at the end. */
function previewStep() {
  const sample = pack.samples.find((s) => s.id === "witch-stairs");
  if (!sample) return null;
  const { plan } = solve({ parts: sample.reading, boxes: {}, label: "replayed", source: "" }, { skill: 3, confirmed: [], want: { "witch-hat": "make" } });
  const steps = plan.manual.steps;
  const step = steps.find((s) => s.partIds.includes("witch-hat")) ?? steps[steps.length - 1];
  return step ? { step, total: steps.length } : null;
}
const PREVIEW = previewStep();

export function Preview() {
  if (!PREVIEW) return null;
  const { step, total } = PREVIEW;
  return (
    <figure className="cn-preview">
      <div className="cn-preview__sheet">
        <div className="cn-preview__head">
          <span className="cn-preview__n" aria-hidden="true">
            {step.n}
          </span>
          <p className="cn-preview__title">{step.title}</p>
        </div>
        <IsoDiagram solids={step.scene.solids} highlight={step.scene.highlight} explode={step.scene.explode} title={`Step ${step.n}: ${step.title}`} className="cn-preview__art" />
        <p className="cn-preview__text">{step.text}</p>
      </div>
      <figcaption>
        What you get: step {step.n} of {total} from the Witch on the stairs manual, made at skill 3.
      </figcaption>
    </figure>
  );
}
