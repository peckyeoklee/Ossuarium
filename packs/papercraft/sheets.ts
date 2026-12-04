import type { Box } from "./geometry";

export const A4 = { w: 210, h: 297 };
export const PRINT_AREA: Box = { x: 10, y: 10, w: 190, h: 277 };
export const GUTTER = 5;

export interface Slot extends Box {
  index: number;
  rotated: boolean;
}

interface Shelf {
  y: number;
  h: number;
  nextX: number;
}

interface Open {
  slots: Slot[];
  shelves: Shelf[];
  nextY: number;
}

type Policy = "lying" | "standing";

function orient(size: { w: number; h: number }, index: number, policy: Policy) {
  const long = Math.max(size.w, size.h);
  const short = Math.min(size.w, size.h);
  const lying = policy === "lying" && long <= PRINT_AREA.w;
  const w = lying ? long : short;
  const h = lying ? short : long;
  return { index, w, h, rotated: w !== size.w };
}

const fits = (item: { w: number; h: number }) => item.w <= PRINT_AREA.w && item.h <= PRINT_AREA.h;

function packWith(sizes: readonly { w: number; h: number }[], policy: Policy): Slot[][] {
  const items = sizes.map((s, i) => orient(s, i, policy)).sort((a, b) => b.h - a.h || b.w - a.w || a.index - b.index);
  const sheets: Open[] = [];
  const place = (sheet: Open, item: (typeof items)[number], x: number, y: number) =>
    sheet.slots.push({ ...item, x: PRINT_AREA.x + x, y: PRINT_AREA.y + y });

  for (const item of items) {
    if (!fits(item)) {
      sheets.push({ slots: [{ ...item, x: PRINT_AREA.x, y: PRINT_AREA.y }], shelves: [], nextY: Infinity });
      continue;
    }
    const onShelf = sheets.flatMap((sheet) => sheet.shelves.map((shelf) => ({ sheet, shelf })))
      .find(({ shelf }) => shelf.h >= item.h && shelf.nextX + item.w <= PRINT_AREA.w);
    if (onShelf) {
      place(onShelf.sheet, item, onShelf.shelf.nextX, onShelf.shelf.y);
      onShelf.shelf.nextX += item.w + GUTTER;
      continue;
    }
    let sheet = sheets.find((s) => s.nextY + item.h <= PRINT_AREA.h);
    if (!sheet) {
      sheet = { slots: [], shelves: [], nextY: 0 };
      sheets.push(sheet);
    }
    sheet.shelves.push({ y: sheet.nextY, h: item.h, nextX: item.w + GUTTER });
    place(sheet, item, 0, sheet.nextY);
    sheet.nextY += item.h + GUTTER;
  }
  return sheets.map((s) => s.slots);
}

export function shelfPack(sizes: readonly { w: number; h: number }[]): Slot[][] {
  const lying = packWith(sizes, "lying");
  const standing = packWith(sizes, "standing");
  return standing.length < lying.length ? standing : lying;
}
