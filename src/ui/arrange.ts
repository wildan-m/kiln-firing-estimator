import type { Piece } from '../collections/catalog.ts';
import { spaceOf, TOLERANCE } from '../pricing/capacity.ts';

/** Depth rows on a shelf: 0 stands at the back wall, 4 at the door. */
export const DEPTH = 5;

export interface Placed {
  piece: Piece;
  /** Shelf the piece stands on, 0 at the bottom. */
  level: number;
  row: number;
  /** Left edge and width as a share of the shelf, 0 to 1. */
  x: number;
  width: number;
}

export interface Arrangement {
  placed: Placed[];
  /** How far each shelf reaches before a tall piece from below cuts it off, 0 to 1. */
  reach: number[];
}

/** The pieces that go into the last kiln: a piece that no longer fits a kiln starts the next one. */
export function lastKiln(load: readonly Piece[], kilnArea: number): Piece[] {
  let used = 0;
  const numbered = load.map((piece) => {
    used += spaceOf(piece);
    return { piece, kiln: Math.ceil(used / kilnArea - TOLERANCE) };
  });
  return numbered.filter(({ kiln }) => kiln === numbered.at(-1)?.kiln).map(({ piece }) => piece);
}

/**
 * Stands pieces on the shelves for the drawing, in the order they were added. Short pieces fill a shelf from
 * the left, tall ones from the right through several shelves, always on the lowest shelf with room.
 * Each piece moves the filled part along by its real share of the shelf, so the drawing agrees with the price.
 */
export function arrange(load: readonly Piece[], shelfArea: number, shelves: number): Arrangement {
  const left = new Array<number>(shelves).fill(0);
  const right = new Array<number>(shelves).fill(1);

  const spots = load.map((piece) => {
    const share = Math.min(1, piece.area / shelfArea);
    const height = Math.min(piece.levels, shelves);
    const rooms = Array.from({ length: shelves - height + 1 }, (_, base) =>
      Math.min(...right.slice(base, base + height)) - Math.max(...left.slice(base, base + height)));
    const free = rooms.findIndex((room) => room >= share * 0.6);
    const level = free < 0 ? rooms.indexOf(Math.max(...rooms)) : free;
    let start = left[level] ?? 0;
    if (height > 1) {
      start = 1 - Math.min(...right.slice(level, level + height));
      right.fill(1 - start - share, level, level + height);
    } else {
      left[level] = start + share;
    }
    return { piece, share, height, level, start, width: Math.min(1, Math.sqrt(share) * 0.92) };
  });

  const reach = new Array<number>(shelves).fill(1);
  const clear = new Array<number>(shelves).fill(1);
  const standing = new Map<string, number>();
  const xOfTall = (start: number, share: number, width: number): number =>
    Math.max(0, (1 - width) * (1 - (share < 1 ? start / (1 - share) : 0)));
  for (const { height, level, start, share, width } of spots) {
    if (height < 2) continue;
    const x = xOfTall(start, share, width);
    for (let shelf = level; shelf < level + height; shelf += 1) {
      clear[shelf] = Math.min(clear[shelf] ?? 1, x);
      if (shelf > level) reach[shelf] = Math.min(reach[shelf] ?? 1, x);
    }
  }

  const placed = spots.map(({ piece, share, height, level, start, width }) => {
    const side = `${level}${height > 1}`;
    const before = standing.get(side) ?? 0;
    standing.set(side, before + 1);
    const rows = Math.max(1, Math.min(DEPTH, Math.round(width / share)));
    const row = rows === 1 ? 2 : Math.round(((before % rows) * (DEPTH - 1)) / (rows - 1));
    const filled = Math.max(right[level] ?? 1, left[level] ?? 0) - share;
    const x = height > 1
      ? xOfTall(start, share, width)
      : filled > 0 ? (start / filled) * Math.max(0, (clear[level] ?? 1) - width) : 0;
    return { piece, level, row, x, width };
  });
  return { placed, reach };
}
