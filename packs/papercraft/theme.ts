import { NO_BODY } from "./build";

export const PRIVACY_LINE = "Drawings only. This page never uses the camera, and your drawing stays on this device.";

// Crayon colours are drawn on white paper, so they are mid-tone and readable there. The app's own chrome
// uses the shared design system in ui/ (data-accent="pumpkin").
export const theme = {
  tokens: {
    paper: "#ffffff",
    paperInk: "#1a1a1a",
    paperLine: "#d9d4c8",
    tabShade: "#e4e4e4",
    crayonBody: "#e8742a",
    crayonHead: "#e9a93a",
    crayonStem: "#4f8a3c",
    crayonHorn: "#c9a227",
    crayonEar: "#8c5a3c",
    crayonEye: "#3b7fc4",
    crayonMouth: "#c2413b",
    crayonArm: "#7aa95c",
    crayonLeg: "#2f7d5b",
    crayonWing: "#6a4c9c",
    crayonTail: "#c95f8a",
    crayonPen: "#111111",
  },
  copy: {
    title: "Paper Haunt",
    privacy: PRIVACY_LINE,
    pen: "Pen",
    undo: "Undo",
    clear: "Start again",
    noBody: NO_BODY,
    previewHint: "Drag to turn it",
    printHint: "Print at 100% scale on A4 card. Cut on the solid lines, fold on the dashed lines, glue the grey tabs.",
  },
} as { tokens: Record<string, string>; copy: Record<string, string> };
