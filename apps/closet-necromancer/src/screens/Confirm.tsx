import { useState } from "react";
import { Button } from "../../../../ui/index";
import { unsure } from "../flow";
import { PhotoParts } from "../PhotoParts";
import type { Reading } from "../reading";
import { Voice } from "../Voice";
import { say } from "../lines";

interface Props {
  reading: Reading;
  keep: Record<string, boolean>;
  onKeep: (partId: string, keep: boolean) => void;
  onRemove: (partId: string) => void;
  onBack: () => void;
  onNext: () => void;
}

/** Check the parts: answer for each unsure one (it stays out until kept), remove anything the reader got wrong. */
export function Confirm({ reading, keep, onKeep, onRemove, onBack, onNext }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const doubts = unsure(reading);
  const doubtIds = doubts.map((p) => p.id);
  const sure = reading.parts.filter((p) => p.category !== "brim" && !doubtIds.includes(p.id));
  const left = doubts.filter((p) => keep[p.id] === false).map((p) => p.id);
  const count = reading.parts.filter((p) => p.category !== "brim").length;
  const hover = (id: string | null) => ({ onMouseEnter: () => setActive(id), onMouseLeave: () => setActive(null), onFocus: () => setActive(id), onBlur: () => setActive(null) });

  return (
    <section className="cn-screen" aria-labelledby="confirm-title">
      <Voice>{say.confirm(count, doubts.length)}</Voice>
      <h1 id="confirm-title" className="cn-title" tabIndex={-1}>
        Check the parts
      </h1>
      <div className="cn-confirm">
        <PhotoParts reading={reading} active={active} unsure={doubtIds} hidden={left} />
        <div className="cn-confirm__lists">
          {doubts.length > 0 && (
            <>
              <h2 className="cn-subtitle">Not sure about</h2>
              <ul className="cn-doubts">
                {doubts.map((p) => {
                  const answer = keep[p.id];
                  return (
                    <li key={p.id} className={`cn-doubt${answer === true ? " is-kept" : ""}`} {...hover(p.id)}>
                      <p className="cn-doubt__q">
                        Is the <strong>{p.label.toLowerCase()}</strong> part of it?
                        <span className="cn-unsure" aria-label="unsure">
                          ?
                        </span>
                      </p>
                      <div className="cn-choice" role="group" aria-label={`${p.label}: keep it or leave it out`}>
                        <button type="button" aria-pressed={answer === true} onClick={() => onKeep(p.id, true)}>
                          Keep it
                        </button>
                        <button type="button" aria-pressed={answer !== true} onClick={() => onKeep(p.id, false)}>
                          Leave it out
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <h2 className="cn-subtitle">Found</h2>
          <ul className="cn-found">
            {sure.map((p) => (
              <li key={p.id} {...hover(p.id)}>
                <span>{p.label}</span>
                {p.parent !== null && (
                  <button type="button" className="cn-remove" onClick={() => onRemove(p.id)} aria-label={`Remove ${p.label}`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="cn-actions">
        <Button variant="quiet" onClick={onBack}>
          Back
        </Button>
        <Button onClick={onNext}>Next: skill and budget</Button>
      </div>
    </section>
  );
}
