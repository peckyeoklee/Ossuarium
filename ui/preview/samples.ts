// Sample thumbnails for the PhotoPicker demo: hand-drawn inline SVGs, bundled (no network).
import type { PhotoSample } from "../PhotoPicker";

const svg = (bg: string, body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#0e0c0a"/></radialGradient></defs><rect width="120" height="120" fill="url(#g)"/>${body}</svg>`,
  )}`;

export const SAMPLES: PhotoSample[] = [
  {
    id: "bat",
    label: "Cardboard bat",
    alt: "A black cardboard bat with spread wings",
    src: svg(
      "#3b3127",
      `<path d="M60 44c-6 0-10 5-10 12v4c-8-10-22-14-38-10 8 4 12 10 12 18 6-4 12-4 16 2 2-6 6-8 10-6l10 22 10-22c4-2 8 0 10 6 4-6 10-6 16-2 0-8 4-14 12-18-16-4-30 0-38 10v-4c0-7-4-12-10-12z" fill="#111"/><path d="M52 46l-3-10 7 7M68 46l3-10-7 7" fill="#111"/><circle cx="56" cy="56" r="2.2" fill="#f2c14e"/><circle cx="64" cy="56" r="2.2" fill="#f2c14e"/>`,
    ),
  },
  {
    id: "pumpkin",
    label: "Paper pumpkin",
    alt: "An orange paper jack-o'-lantern",
    src: svg(
      "#4a2a12",
      `<ellipse cx="60" cy="68" rx="34" ry="28" fill="#e9772c"/><ellipse cx="60" cy="68" rx="14" ry="28" fill="#f38b3c"/><rect x="56" y="34" width="8" height="10" rx="2" fill="#5a7a3a"/><path d="M44 62l7-7 7 7zM62 62l7-7 7 7z" fill="#2a1406"/><path d="M44 76q16 12 32 0l-6 3-4-3-6 4-6-4-4 3z" fill="#2a1406"/>`,
    ),
  },
  {
    id: "ghost",
    label: "Sheet ghost",
    alt: "A white sheet ghost costume",
    src: svg(
      "#2f3436",
      `<path d="M36 96V56c0-16 11-28 24-28s24 12 24 28v40l-6-6-6 6-6-6-6 6-6-6-6 6-6-6z" fill="#ece6da"/><ellipse cx="52" cy="58" rx="4" ry="6" fill="#1a1712"/><ellipse cx="68" cy="58" rx="4" ry="6" fill="#1a1712"/><ellipse cx="60" cy="72" rx="4" ry="5" fill="#1a1712"/>`,
    ),
  },
];
