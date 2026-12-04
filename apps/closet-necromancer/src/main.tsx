import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { setAccent } from "../../../ui/index";
import { App } from "./App";
import "./styles.css";

setAccent(document.documentElement, "candle");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
