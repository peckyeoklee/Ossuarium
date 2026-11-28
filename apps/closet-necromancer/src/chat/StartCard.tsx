import { useEffect, useState } from "react";
import { fetchSamples, sampleUrl, type Sample } from "../api";
import { copy } from "../theme";

interface Props {
  active: boolean;
  onSample: (s: Sample) => void;
  onUpload: (f: File) => void;
  onWitch: () => void;
}

/** The first message's card: upload a picture, try a real sample photo, or use the drawn witch. */
export function StartCard({ active, onSample, onUpload, onWitch }: Props) {
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  useEffect(() => {
    fetchSamples().then(setSamples, (e: Error) => setListError(e.message));
  }, []);
  if (!active) return null;

  return (
    <div className="card start-card">
      <label className="upload">
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />
        Upload a costume picture
      </label>
      <p className="small muted">
        An adult in costume or a character drawing, never a child. It is read by the AI and not stored; a new picture costs about 1.5 cents.
      </p>
      <p className="small">Or try a real photo:</p>
      {listError && <p className="small muted">{listError}</p>}
      <ul className="samples">
        {samples?.map((s) => (
          <li key={s.id}>
            <button type="button" className="sample" onClick={() => onSample(s)} title={`${s.author}, ${s.licence}`}>
              <img src={sampleUrl(s.id)} alt={s.id.replace(/-/g, " ")} loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <p className="small muted">Sample photos from Wikimedia Commons under CC licences; hover for the author.</p>
      <button type="button" className="chip" onClick={onWitch}>
        Use the drawn lantern witch <span className="badge">{copy.seeded}</span>
      </button>
    </div>
  );
}
