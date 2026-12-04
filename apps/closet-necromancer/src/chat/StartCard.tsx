import { useEffect, useState } from "react";
import { getStatus, sendKey, type ProxyStatus } from "../readerClient";
import { samplePhotos, type SamplePhoto } from "../samples";

interface Props {
  active: boolean;
  onSample: (s: SamplePhoto) => void;
  onUpload: (f: File) => void;
  onWitch: () => void;
}

/** The first card: a sample photo (replayed reading), the drawn witch, or your own picture (live model reading). */
export function StartCard({ active, onSample, onUpload, onWitch }: Props) {
  const [status, setStatus] = useState<ProxyStatus>({ up: false });
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const refresh = () => getStatus().then(setStatus);
  useEffect(() => {
    void refresh();
  }, []);
  if (!active) return null;

  const save = async (key: string) => {
    setError("");
    try {
      await sendKey(key);
      setTyped("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "could not reach the local reader");
    }
    await refresh();
  };
  const canRead = status.up && status.hasKey;

  return (
    <div className="card start-card">
      <p className="small">Pick a real photo. Its parts are a recorded model reading, replayed (no key, no cost):</p>
      <ul className="samples">
        {samplePhotos.map((s) => (
          <li key={s.id}>
            <button type="button" className="sample" onClick={() => onSample(s)} title={`Photo: ${s.credit}`}>
              <img src={s.url} alt={s.id.replace(/-/g, " ")} loading="lazy" />
            </button>
          </li>
        ))}
      </ul>
      <p className="small muted">Sample photos from Wikimedia Commons under CC licences; hover for the author.</p>
      <button type="button" className="chip" onClick={onWitch}>
        Use the drawn lantern witch <span className="badge">replayed</span>
      </button>

      <hr />
      <p className="small">Or read your own picture with a vision model:</p>
      <label className={`upload${canRead ? "" : " disabled"}`}>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={!canRead}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />
        Upload a costume picture
      </label>
      {!status.up ? (
        <p className="small muted">
          The local reader is not running. Start it with <code>npm run reader:server</code> (it listens on 127.0.0.1 only), then{" "}
          <button type="button" className="ghost small-btn" onClick={() => void refresh()}>
            check again
          </button>
        </p>
      ) : !status.hasKey ? (
        <div className="row">
          <input type="password" autoComplete="off" aria-label="Reader key" placeholder="paste your OpenRouter key" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="button" disabled={typed.trim() === ""} onClick={() => void save(typed)}>
            Save key for this session
          </button>
        </div>
      ) : (
        <p className="small muted">
          Key held by the local reader ({status.source === "env" ? "from its environment" : "memory only"}).{" "}
          {status.source === "memory" && (
            <button type="button" className="ghost small-btn" onClick={() => void save("")}>
              Forget it
            </button>
          )}
        </p>
      )}
      {error && <p className="small warn-text">{error}</p>}
      <p className="small muted">An adult in costume or a character drawing, never a child. The picture goes to the model through the local reader and is not stored. The key never reaches this page after you save it.</p>
    </div>
  );
}
