// Hand-drawn stand-ins for the sample photos, one per packs/example sample. Flat fills, bundled inline (no network).
// The demo's reader replays the sample's recorded reading; these pictures are only what a person would have shot.

const BG = "#2a2520";
const GROUND = "#3a332b";
const WOOD = "#c99a62";
const WOOD_DARK = "#8c6440";
const ROOF = "#7b3f2c";
const HOLE = "#1d150e";
const METAL = "#d8cfbd";

const svg = (body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${BG}"/><rect y="104" width="120" height="16" fill="${GROUND}"/>${body}</svg>`,
  )}`;

const house = (x: number, y: number, w: number, h: number, perch: boolean) => {
  const cx = x + w / 2;
  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${WOOD}"/>`,
    `<rect x="${x + w - 7}" y="${y}" width="7" height="${h}" fill="${WOOD_DARK}" opacity=".45"/>`,
    `<circle cx="${cx}" cy="${y + h * 0.38}" r="${w * 0.13}" fill="${HOLE}"/>`,
    perch ? `<rect x="${cx - 2}" y="${y + h * 0.62}" width="4" height="9" rx="1.5" fill="${WOOD_DARK}"/>` : "",
    `<polygon points="${x - 7},${y + 2} ${cx},${y - w * 0.5} ${x + w + 7},${y + 2}" fill="${ROOF}"/>`,
  ].join("");
};
const hook = (cx: number, top: number) =>
  `<circle cx="${cx}" cy="${top - 4}" r="3.6" fill="none" stroke="${METAL}" stroke-width="1.8"/><rect x="${cx - 0.9}" y="${top - 1}" width="1.8" height="4" fill="${METAL}"/>`;

const onBoard = (perch: boolean, withHook: boolean) =>
  svg(
    [
      `<rect x="14" y="96" width="92" height="8" fill="${WOOD_DARK}"/>`,
      `<rect x="18" y="62" width="5" height="34" fill="${WOOD_DARK}"/><rect x="97" y="62" width="5" height="34" fill="${WOOD_DARK}"/>`,
      house(36, 56, 48, 40, perch),
      withHook ? hook(60, 32) : "",
    ].join(""),
  );

const onPole = svg(
  [
    `<rect x="38" y="99" width="44" height="6" fill="${WOOD_DARK}"/>`,
    `<rect x="57" y="60" width="6" height="40" fill="${WOOD_DARK}"/>`,
    house(40, 32, 40, 30, true),
    hook(60, 14),
  ].join(""),
);

export const PICTURES: Record<string, { src: string; alt: string }> = {
  "birdhouse-full": { src: onBoard(true, true), alt: "A wooden birdhouse on a base board, with 2 corner posts, a perch and a hanging hook" },
  "birdhouse-plain": { src: onBoard(false, false), alt: "A plain wooden birdhouse on a base board with 2 corner posts" },
  "birdhouse-pole": { src: onPole, alt: "A wooden birdhouse on a single pole, with a perch and a hanging hook" },
};
