// House reference drawing for packs that supply their own model through `theme` (design.md "Reference layout").
// The three original drawings (lantern witch, soup in a bread bowl, three-eyed box monster) are not in the repo;
// this is one small paper-sculpt box monster in the same style, drawn from the spec's rules.

/** Reference anchors for the drawing below, in stage coordinates (1000 x 640). */
export const RISO_REFERENCE_ANCHORS: Record<string, [number, number]> = {
  "horn-left": [455, 190],
  "horn-right": [545, 190],
  body: [500, 340],
};

export function RisoReference({ label = "Paper-sculpt box monster with two horns" }: { label?: string }) {
  return (
    <svg viewBox="0 0 1000 640" width="100%" height="100%" role="img" aria-label={label} fill="var(--face)" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round">
      <path d="M360 470 L700 470" fill="none" strokeDasharray="6 6" />
      <g data-part="body">
        <path d="M500 200 L580 240 L500 280 L420 240 Z" />
        <path d="M420 240 L500 280 L500 430 L420 390 Z" fill="var(--face)" />
        <path d="M500 280 L580 240 L580 390 L500 430 Z" fill="var(--shade)" />
      </g>
      <g data-part="horn-left">
        <path d="M462 236 L448 150 L486 248 Z" />
      </g>
      <g data-part="horn-right">
        <path d="M538 236 L552 150 L514 248 Z" fill="var(--shade)" />
      </g>
    </svg>
  );
}
