// The app side of the samples: the photo, its credit, and the part boxes from the same recorded reading (for the overlay).
// The parts themselves come from the pack (packs/costume/samples).
import type { Region } from "./reading";

export interface SamplePhoto {
  id: string;
  url: string;
  width: number;
  height: number;
  credit: string;
  boxes: Record<string, Region>;
}

export const samplePhotos: SamplePhoto[] = [
  {
    id: "witch-stairs",
    url: "./samples/witch-stairs.jpg",
    width: 960,
    height: 1443,
    credit: "Maryland GovPics, CC BY 2.0",
    boxes: {"dress":{"x":0.2,"y":0.26,"w":0.45,"h":0.5},"cape":{"x":0.2,"y":0.25,"w":0.52,"h":0.57},"leggings":{"x":0.5,"y":0.71,"w":0.12,"h":0.07},"sandals":{"x":0.48,"y":0.77,"w":0.16,"h":0.08},"witch-hat":{"x":0.3,"y":0.06,"w":0.26,"h":0.17},"bracelet":{"x":0.55,"y":0.44,"w":0.05,"h":0.03}},
  },
  {
    id: "witch-pink-skirt",
    url: "./samples/witch-pink-skirt.jpg",
    width: 960,
    height: 1446,
    credit: "Joe Mabel, CC BY-SA 4.0",
    boxes: {"black-top":{"x":0.34,"y":0.3,"w":0.16,"h":0.2},"velvet-cloak":{"x":0.2,"y":0.27,"w":0.55,"h":0.69},"pink-skirt":{"x":0.27,"y":0.49,"w":0.29,"h":0.38},"skirt-sash":{"x":0.4,"y":0.49,"w":0.1,"h":0.22},"lace-up-shoes":{"x":0.35,"y":0.82,"w":0.2,"h":0.15},"witch-hat":{"x":0.2,"y":0.1,"w":0.42,"h":0.18},"glasses":{"x":0.38,"y":0.22,"w":0.09,"h":0.025},"lipstick":{"x":0.4,"y":0.25,"w":0.04,"h":0.01}},
  },
  {
    id: "vampire-pirate-hat",
    url: "./samples/vampire-pirate-hat.jpg",
    width: 960,
    height: 1440,
    credit: "Kora27, CC BY-SA 4.0",
    boxes: {"dress":{"x":0.17,"y":0.42,"w":0.78,"h":0.58},"wig":{"x":0.25,"y":0.03,"w":0.62,"h":0.58},"hat":{"x":0.31,"y":0.07,"w":0.54,"h":0.3},"makeup":{"x":0.42,"y":0.19,"w":0.2,"h":0.18},"lace-shawl":{"x":0.12,"y":0.5,"w":0.8,"h":0.5},"necklace":{"x":0.46,"y":0.4,"w":0.15,"h":0.1},"cameo":{"x":0.44,"y":0.52,"w":0.14,"h":0.17},"belt":{"x":0.34,"y":0.63,"w":0.41,"h":0.09},"gloves":{"x":0.29,"y":0.65,"w":0.38,"h":0.19}},
  },
  {
    id: "vampire-street",
    url: "./samples/vampire-street.jpg",
    width: 960,
    height: 1440,
    credit: "Kora27, CC BY-SA 4.0",
    boxes: {"shirt":{"x":0.36,"y":0.34,"w":0.31,"h":0.2},"jacket":{"x":0.32,"y":0.18,"w":0.43,"h":0.35},"cape":{"x":0.33,"y":0.18,"w":0.43,"h":0.68},"jabot":{"x":0.41,"y":0.17,"w":0.18,"h":0.18},"cuffs":{"x":0.3,"y":0.49,"w":0.43,"h":0.1},"trousers":{"x":0.37,"y":0.44,"w":0.28,"h":0.48},"shoes":{"x":0.39,"y":0.91,"w":0.23,"h":0.05},"hair":{"x":0.37,"y":0.08,"w":0.28,"h":0.24},"hat":{"x":0.46,"y":0.01,"w":0.2,"h":0.1},"glasses":{"x":0.49,"y":0.095,"w":0.13,"h":0.02},"makeup":{"x":0.5,"y":0.09,"w":0.12,"h":0.09}},
  },
];

/** Regions of the drawn lantern witch (fractions of the 300 x 500 drawing), hand-placed. */
export const witchBoxes: Record<string, Region> = {
  blouse: { x: 0.36, y: 0.27, w: 0.28, h: 0.2 },
  wig: { x: 0.38, y: 0.1, w: 0.24, h: 0.2 },
  hat: { x: 0.33, y: 0.0, w: 0.34, h: 0.14 },
  "face-paint": { x: 0.44, y: 0.13, w: 0.12, h: 0.09 },
  cape: { x: 0.26, y: 0.22, w: 0.48, h: 0.55 },
  skirt: { x: 0.32, y: 0.46, w: 0.36, h: 0.36 },
  boots: { x: 0.37, y: 0.84, w: 0.26, h: 0.14 },
  lantern: { x: 0.68, y: 0.42, w: 0.12, h: 0.14 },
  broom: { x: 0.12, y: 0.2, w: 0.14, h: 0.75 },
};
