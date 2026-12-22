/** What the estimator works with once the collection rows have been read and checked. */

export interface Piece {
  slug: string;
  name: string;
  plural: string;
  aliases: string[];
  /** Shelf space of one piece, including the gap left around it. */
  area: number;
  /** Shelf levels the piece blocks: Short 1, Tall 2, Extra tall 3. */
  levels: number;
  surcharge: number;
  icon: string;
}

export interface Tier {
  slug: string;
  name: string;
  shelves: number;
  price: number;
  service: string;
  description: string;
}

export interface Extra {
  slug: string;
  name: string;
  /** True for a percentage of the firing price, false for a flat fee. */
  percent: boolean;
  amount: number;
  description: string;
  effect: string;
}

export interface Settings {
  studio: string;
  currency: string;
  areaUnit: string;
  shelfArea: number;
  shelvesPerKiln: number;
  rangePercent: number;
  roundingStep: number;
  minimumCharge: number;
  promo: string;
  bookingUrl: string;
  bookingButton: string;
  bookingLine: string;
  loadsTitle: string;
  loadsLine: string;
  textNumber: string;
  photoButton: string;
  photoPrompt: string;
  photoMessage: string;
  entryHint: string;
  emptyMessage: string;
  note: string;
}

export interface Catalog {
  pieces: Piece[];
  tiers: Tier[];
  extras: Extra[];
  settings: Settings;
}

export type RowStatus = 'used' | 'hidden' | 'skipped';

export interface RowReport {
  label: string;
  status: RowStatus;
  values: string;
}

export interface CollectionReport {
  title: string;
  rows: RowReport[];
  /** Something is left out or switched off until staff fix it. */
  problems: string[];
  /** Worth knowing, nothing is broken. */
  notes: string[];
}

export interface ReadResult {
  /** Null when there is not enough valid content to show a price. */
  catalog: Catalog | null;
  reports: CollectionReport[];
}
