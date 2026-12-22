import type { Catalog, Extra, Piece, Tier } from '../collections/catalog.ts';
import { measureLoad, TOLERANCE, type Usage } from './capacity.ts';

export interface PriceLine {
  label: string;
  detail: string;
  amount: number;
}

export interface Estimate extends Usage {
  /** The tier that fits the load, or the part of it that goes past the last full kiln. */
  tier: Tier;
  title: string;
  service: string;
  lines: PriceLine[];
  /** Calculated price before the range is applied. */
  total: number;
  low: number;
  high: number;
  /** Shelf area still free before the price moves to the next tier. */
  roomLeft: number;
}

const toCents = (value: number): number => Math.round(value * 100) / 100;

/** "3 x Large bowl, 1 x Teapot" */
export function countPieces(load: readonly Piece[]): string {
  const counts = new Map<string, number>();
  for (const { name } of load) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => `${count} x ${name}`).join(', ');
}

/**
 * Turns a load into a price range. Returns null for an empty load.
 *
 * 1. The smallest tier that fits sets the price. Past the largest tier, whole largest tiers are added first.
 * 2. Piece surcharges are added, then extras: a percentage of the price so far, or a flat fee.
 * 3. A total below the minimum charge is raised to it.
 * 4. The range opens by the range percentage. The low end rounds down and the high end rounds up
 *    to the rounding step, and the low end never goes below the minimum charge.
 */
export function estimateLoad(load: readonly Piece[], chosen: readonly Extra[], { tiers, settings }: Catalog): Estimate | null {
  const usage = measureLoad(load, settings);
  const largest = tiers.at(-1);
  if (!load.length || !largest) return null;

  const whole = Math.floor(usage.shelves / largest.shelves + TOLERANCE);
  const rest = usage.shelves - whole * largest.shelves;
  const partial = rest > TOLERANCE ? tiers.find(({ shelves }) => shelves + TOLERANCE >= rest) : undefined;

  const lines: PriceLine[] = [];
  let total = 0;
  const add = (label: string, amount: number, detail = ''): void => {
    lines.push({ label, detail, amount: toCents(amount) });
    total = toCents(total + amount);
  };

  // A rest that needs the largest size too counts as one more of it: "2 x Full kiln".
  const kilns = partial === largest ? whole + 1 : whole;
  const smaller = partial === largest ? undefined : partial;
  if (kilns > 1 || (kilns && smaller)) add(`${kilns} x ${largest.name}`, kilns * largest.price);
  else if (kilns) add(largest.name, largest.price);
  if (smaller) add(smaller.name, smaller.price);
  const sizes = lines.map(({ label }) => label).join(' + ');

  const special = load.filter((piece) => piece.surcharge > 0);
  if (special.length) add('Piece surcharges', special.reduce((sum, piece) => sum + piece.surcharge, 0), countPieces(special));

  const firingPrice = total;
  for (const { name, percent, amount } of chosen) {
    add(percent ? `${name}, ${amount}%` : name, percent ? (firingPrice * amount) / 100 : amount);
  }

  const { minimumCharge, rangePercent, roundingStep: step } = settings;
  if (total < minimumCharge) add('Raised to the minimum charge', minimumCharge - total);

  const low = Math.floor((total * (1 - rangePercent / 100)) / step + TOLERANCE) * step;
  const high = Math.ceil((total * (1 + rangePercent / 100)) / step - TOLERANCE) * step;
  return {
    ...usage,
    tier: partial ?? largest,
    title: (usage.loads > 1 && settings.loadsTitle) || sizes,
    service: (whole || !partial ? largest : partial).service,
    lines,
    total,
    low: toCents(Math.max(low, minimumCharge)),
    high: toCents(high),
    roomLeft: partial ? Math.floor((partial.shelves - rest) * settings.shelfArea + TOLERANCE) : 0,
  };
}
