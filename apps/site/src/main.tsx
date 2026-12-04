import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./site.css";

document.documentElement.dataset.accent = "bone";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
