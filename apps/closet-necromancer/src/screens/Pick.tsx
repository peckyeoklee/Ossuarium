import { PhotoPicker } from "../../../../ui/index";
import { samplePhotos } from "../samples";
import { Voice } from "../Voice";
import { say } from "../lines";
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
}

export function Pick({ picked, notice, onSample, onFile }: Props) {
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
        />
        {notice && (
          <p className="cn-hint">
            Running it on your own machine? Start the local reader with <code>npm run reader:server</code> and a key in <code>.env</code>, then upload again.
          </p>
        )}
      </div>
      <Preview />
    </section>
  );
}
