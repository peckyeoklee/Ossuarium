import { PhotoPicker } from "../../../../ui/index";
import { samplePhotos } from "../samples";
import { Voice } from "../Voice";
import { say } from "../lines";
import { OwnKey } from "./OwnKey";
import { Preview } from "./Preview";

const NAME: Record<string, string> = {
  "witch-stairs": "Witch on the stairs",
  "witch-pink-skirt": "Witch in pink",
  "vampire-pirate-hat": "Vampire, wide hat",
  "vampire-street": "Vampire, top hat",
};
export const sampleName = (id: string) => NAME[id] ?? id;

interface Props {
  picked: string | null;
  notice: string | null;
  onSample: (id: string) => void;
  onFile: (f: File) => void;
  /** a plain reason the last upload failed, shown under the picker. */
  detail?: string | null;
  /** show the "use your own key" form (no reader is available for the upload waiting on it). */
  askKey?: boolean;
  onKey?: (key: string) => void;
  onCancelKey?: () => void;
  /** a pasted key is held in memory; offer to forget it. */
  hasOwnKey?: boolean;
  onForgetKey?: () => void;
  /** the page runs on localhost, so the local reader proxy is an option worth naming. */
  local?: boolean;
}

export function Pick({ picked, notice, onSample, onFile, detail = null, askKey = false, onKey, onCancelKey, hasOwnKey = false, onForgetKey, local = false }: Props) {
  return (
    <section className="cn-screen cn-pick" aria-labelledby="pick-title">
      <div className="cn-pick__main">
        <Voice live={notice !== null}>{notice ?? say.pick}</Voice>
        <h1 id="pick-title" className="cn-title" tabIndex={-1}>
          Pick a costume
        </h1>
        <PhotoPicker
          label="Start from a sample photo, or upload your own"
          samples={samplePhotos.map((s) => ({ id: s.id, label: sampleName(s.id), src: s.url, alt: `${sampleName(s.id)}: photo by ${s.credit}` }))}
          selected={picked}
          onSample={onSample}
          onFile={onFile}
          maxBytes={25 * 1024 * 1024}
        />
        {detail && <p className="cn-hint">{detail}</p>}
        {askKey && onKey && onCancelKey && <OwnKey onKey={onKey} onCancel={onCancelKey} />}
        {askKey && local && (
          <p className="cn-hint">
            Or start the local reader with <code>npm run reader:server</code> and a key in <code>.env</code>, then upload again.
          </p>
        )}
        {hasOwnKey && !askKey && onForgetKey && (
          <p className="cn-hint">
            Your OpenRouter key is held in this tab for uploads.{" "}
            <button type="button" className="cn-textbtn" onClick={onForgetKey}>
              Forget it
            </button>
          </p>
        )}
      </div>
      <Preview />
    </section>
  );
}
