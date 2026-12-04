import { useState } from "react";
import { Chat } from "./chat/Chat";

/** The Necromancer's conversation. Starting over remounts it with a fresh state. */
export function App() {
  const [run, setRun] = useState(0);
  return <Chat key={run} onRestart={() => setRun((n) => n + 1)} />;
}
