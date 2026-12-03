import { useEffect, useState } from "react";
import { getStatus, sendKey, type ProxyStatus } from "./readerClient";

/** Key box. The key lives in this input only while typing; Save sends it to the local server and clears the input. */
export function ReaderBox({ onStatus }: { onStatus: (s: ProxyStatus) => void }) {
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<ProxyStatus>({ up: false });
  const [error, setError] = useState("");

  const refresh = async () => {
    const s = await getStatus();
    setStatus(s);
    onStatus(s);
  };
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save(key: string) {
    setError("");
    try {
      await sendKey(key);
      setTyped("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "could not reach the local server");
    }
    await refresh();
  }

  return (
    <fieldset>
      <legend>Reader key</legend>
      <p>
        <small>Key stays on your computer: the local server holds it in memory.</small>
      </p>
      <input
        type="password"
        autoComplete="off"
        aria-label="Reader key"
        placeholder="paste your key"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />{" "}
      <button disabled={typed.trim() === "" || !status.up} onClick={() => void save(typed)}>
        Save key for this session
      </button>{" "}
      <button disabled={!status.up} onClick={() => void save("")}>
        Forget
      </button>{" "}
      <button onClick={() => void refresh()}>check server</button>
      <p role="status">
        {!status.up
          ? "local server not running (npm run reader:server)"
          : status.hasKey
            ? status.source === "env"
              ? "key held by local server (from its environment)"
              : "key held by local server (memory only)"
            : "no key"}
      </p>
      {error && <p className="error">{error}</p>}
    </fieldset>
  );
}
