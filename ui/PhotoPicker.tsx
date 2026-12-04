import { useEffect, useId, useState } from "react";
import type { DragEvent } from "react";

export interface PhotoSample {
  id: string;
  label: string;
  /** an image URL bundled with the app (no network fetch by this component). */
  src: string;
  alt?: string;
}

export interface PhotoPickerProps {
  samples: readonly PhotoSample[];
  /** the selected sample id, "upload" when the user's own file is chosen, or null. */
  selected?: string | null;
  onSample: (id: string) => void;
  /** omit to hide "upload your own" entirely (for example, in a children's app). */
  onFile?: (file: File) => void;
  /** default "image/*". */
  accept?: string;
  /** default 10 MB. */
  maxBytes?: number;
  /** heading for the group. */
  label?: string;
  className?: string;
}

const MB = 1024 * 1024;

/** Pick a sample picture or drop in your own. The file stays in the browser; this component sends nothing anywhere. */
export function PhotoPicker({ samples, selected = null, onSample, onFile, accept = "image/*", maxBytes = 10 * MB, label = "Choose a picture", className }: PhotoPickerProps) {
  const inputId = useId();
  const headingId = useId();
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  const take = (file: File | undefined) => {
    if (!file || !onFile) return;
    if (!file.type.startsWith("image/")) return setError(`"${file.name}" is not a picture. Try a JPG, PNG or WebP.`);
    if (file.size > maxBytes) return setError(`That picture is over ${Math.round(maxBytes / MB)} MB. Try a smaller one.`);
    setError(null);
    setPreview({ url: URL.createObjectURL(file), name: file.name });
    onFile(file);
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files[0]);
  };

  return (
    <section className={["sk-picker", className].filter(Boolean).join(" ")} aria-labelledby={headingId}>
      <h3 id={headingId} className="sk-picker__label">{label}</h3>
      <ul className="sk-picker__grid">
        {samples.map((s) => (
          <li key={s.id}>
            <button type="button" className="sk-picker__sample" aria-pressed={selected === s.id} onClick={() => onSample(s.id)}>
              <img src={s.src} alt={s.alt ?? ""} draggable={false} />
              <span className="sk-picker__name">{s.label}</span>
            </button>
          </li>
        ))}
        {onFile && (
          <li className="sk-picker__upload-cell">
            <label
              htmlFor={inputId}
              className={["sk-picker__drop", over && "is-over", selected === "upload" && "is-selected"].filter(Boolean).join(" ")}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={onDrop}
            >
              {preview && selected === "upload" ? (
                <img src={preview.url} alt="" className="sk-picker__own" />
              ) : (
                <span className="sk-picker__plus" aria-hidden="true">+</span>
              )}
              <span className="sk-picker__name">{preview && selected === "upload" ? preview.name : "Upload your own"}</span>
              <span className="sk-picker__hint">or drop a picture here</span>
            </label>
            <input
              id={inputId}
              className="sk-visually-hidden"
              type="file"
              accept={accept}
              onChange={(e) => {
                take(e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </li>
        )}
      </ul>
      {error && (
        <p className="sk-picker__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
