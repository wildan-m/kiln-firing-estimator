import type { Piece, Settings } from '../collections/catalog.ts';

/**
 * The capacity rule. A piece takes its shelf area once for every shelf level it blocks,
 * so a tall vase with 36 sq in of shelf area uses 72 sq in of the kiln.
 */
export const spaceOf = (piece: Piece): number => piece.area * piece.levels;

/** Rounding noise allowed when a load is compared with a tier: a load that fits exactly, fits. */
export const TOLERANCE = 1e-6;

export interface Usage {
  /** Shelf area taken by the whole load. */
  area: number;
  /** The same load counted in full shelves. */
  shelves: number;
  /** Kilns needed, 0 for an empty load. */
  loads: number;
}

export function measureLoad(load: readonly Piece[], { shelfArea, shelvesPerKiln }: Settings): Usage {
  const area = load.reduce((sum, piece) => sum + spaceOf(piece), 0);
  const shelves = area / shelfArea;
  return { area, shelves, loads: Math.max(0, Math.ceil(shelves / shelvesPerKiln - TOLERANCE)) };
}
