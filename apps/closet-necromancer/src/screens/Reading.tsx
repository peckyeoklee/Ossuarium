import { Button } from "../../../../ui/index";
import { Voice } from "../Voice";
import { say } from "../lines";

export function Reading({ preview, onCancel }: { preview: string | null; onCancel: () => void }) {
  return (
    <section className="cn-screen" aria-labelledby="reading-title" aria-busy="true">
      <Voice live>{say.reading}</Voice>
      <h1 id="reading-title" className="cn-title" tabIndex={-1}>
        Reading your photo
      </h1>
      <div className="cn-reading">
        {preview && <img src={preview} alt="Your photo" />}
        <div className="cn-reading__bar" aria-hidden="true" />
      </div>
      <div className="cn-actions">
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </section>
  );
}
