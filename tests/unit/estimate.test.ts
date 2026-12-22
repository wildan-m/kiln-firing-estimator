import { describe, expect, it } from 'vitest';
import type { Extra, Piece, Settings } from '../../src/collections/catalog.ts';
import { measureLoad, spaceOf } from '../../src/pricing/capacity.ts';
import { countPieces, estimateLoad, type Estimate } from '../../src/pricing/estimate.ts';
import { formatMoney, formatRange } from '../../src/pricing/money.ts';
import { catalog, extra, piece, settings, tier } from './fixtures.ts';

const times = (count: number, item: Piece): Piece[] => Array.from({ length: count }, () => item);

const estimate = (load: Piece[], chosen: Extra[] = [], overrides: Partial<Settings> = {}): Estimate => {
  const result = estimateLoad(load, chosen, catalog(overrides));
  if (!result) throw new Error('Expected an estimate');
  return result;
};

/** One square inch, so a load of n pieces uses exactly n square inches of a 400 sq in shelf. */
const crumb = piece('Crumb', { area: 1 });

describe('capacity rule', () => {
  it('counts the shelf area once per level a piece blocks', () => {
    expect(spaceOf(piece('Bowl', { area: 30, levels: 1 }))).toBe(30);
    expect(spaceOf(piece('Vase', { area: 30, levels: 2 }))).toBe(60);
    expect(spaceOf(piece('Floor vase', { area: 30, levels: 3 }))).toBe(90);
  });

  it('adds pieces up in shelves and kiln loads', () => {
    const load = [...times(10, piece('Mug', { area: 20 })), piece('Vase', { area: 100, levels: 2 })];
    expect(measureLoad(load, settings())).toEqual({ area: 400, shelves: 1, loads: 1 });
    expect(measureLoad([], settings())).toEqual({ area: 0, shelves: 0, loads: 0 });
    expect(measureLoad(times(2000, crumb), settings()).loads).toBe(1);
    expect(measureLoad(times(2001, crumb), settings()).loads).toBe(2);
  });
});

describe('tiers', () => {
  it.each([
    [1, 'Quarter shelf'],
    [100, 'Quarter shelf'],
    [101, 'Half shelf'],
    [200, 'Half shelf'],
    [201, 'Full shelf'],
    [400, 'Full shelf'],
    [401, 'Half kiln'],
    [1000, 'Half kiln'],
    [1001, 'Full kiln'],
    [2000, 'Full kiln'],
  ])('puts %d sq in of ware in %s', (area, title) => {
    expect(estimate(times(area, crumb)).title).toBe(title);
  });

  it('keeps a load that fits a tier exactly in that tier, even with awkward fractions', () => {
    const third = piece('Third', { area: 400 / 3 });
    expect(estimate(times(3, third)).title).toBe('Full shelf');
  });

  it('lets a tall piece push the load into a bigger tier', () => {
    expect(estimate([piece('Bowl', { area: 90 })]).title).toBe('Quarter shelf');
    expect(estimate([piece('Vase', { area: 90, levels: 2 })]).title).toBe('Half shelf');
    expect(estimate([piece('Floor vase', { area: 90, levels: 3 })]).title).toBe('Full shelf');
  });

  it('says how much room is left at the same price', () => {
    expect(estimate(times(130, crumb)).roomLeft).toBe(70);
    expect(estimate(times(200, crumb)).roomLeft).toBe(0);
  });
});

describe('more than one kiln load', () => {
  it('charges whole kilns plus the tier that fits the rest', () => {
    const result = estimate(times(2000 + 150, crumb));
    expect(result.loads).toBe(2);
    expect(result.title).toBe('More than one kiln load');
    expect(result.lines.map(({ label, amount }) => [label, amount])).toEqual([
      ['1 x Full kiln', 200],
      ['Half shelf', 28],
    ]);
    expect(result.total).toBe(228);
    expect(result.service).toBe('Full kiln firing');
  });

  it('counts two exact kiln loads as two full kilns and nothing more', () => {
    const result = estimate(times(4000, crumb));
    expect(result.loads).toBe(2);
    expect(result.lines).toEqual([{ label: '2 x Full kiln', detail: '', amount: 400 }]);
    expect(result.roomLeft).toBe(0);
  });

  it('counts a rest that needs the largest tier as one more of it', () => {
    const result = estimate(times(3500, crumb));
    expect(result.lines).toEqual([{ label: '2 x Full kiln', detail: '', amount: 400 }]);
    expect(result).toMatchObject({ loads: 2, total: 400, roomLeft: 500, service: 'Full kiln firing' });
  });

  it('prices a full kiln from the largest tier left when the full kiln tier is missing', () => {
    const content = catalog();
    content.tiers.pop();
    const result = estimateLoad(times(2000, crumb), [], content);
    expect(result?.title).toBe('2 x Half kiln');
    expect(result?.total).toBe(220);
  });
});

describe('surcharges and extras', () => {
  const planter = piece('Planter', { area: 50, surcharge: 2.5 });
  const glaze = extra('Glaze firing', 40, true);
  const cone10 = extra('Cone 10', 25, true);
  const rush = extra('Rush', 25, false);

  it('adds the surcharge of every piece', () => {
    const result = estimate([planter, planter, piece('Mug')]);
    expect(result.lines[1]).toEqual({ label: 'Piece surcharges', detail: '2 x Planter', amount: 5 });
    expect(result.total).toBe(33);
  });

  it('takes percentages from the firing price, never from another extra', () => {
    const result = estimate(times(400, crumb), [glaze, rush, cone10]);
    expect(result.lines.map(({ label, amount }) => [label, amount])).toEqual([
      ['Full shelf', 48],
      ['Glaze firing, 40%', 19.2],
      ['Rush', 25],
      ['Cone 10, 25%', 12],
    ]);
    expect(result.total).toBe(104.2);
  });

  it('includes piece surcharges in the price a percentage is taken from', () => {
    expect(estimate([planter, planter], [glaze]).total).toBe(29.4);
  });

  it('counts pieces by name in the order they were added', () => {
    expect(countPieces([planter, piece('Mug'), planter])).toBe('2 x Planter, 1 x Mug');
  });
});

describe('range, rounding and minimum', () => {
  const shelf = times(400, crumb);

  it('opens the range on both sides and rounds outwards to the step', () => {
    expect(estimate(shelf)).toMatchObject({ total: 48, low: 40, high: 55 });
    expect(estimate(shelf, [], { roundingStep: 1 })).toMatchObject({ low: 43, high: 53 });
    expect(estimate(shelf, [], { roundingStep: 0.5 })).toMatchObject({ low: 43, high: 53 });
    expect(estimate(shelf, [], { roundingStep: 0.25 })).toMatchObject({ low: 43, high: 53 });
  });

  it('does not push an exact multiple of the step to the next one', () => {
    expect(estimate(shelf, [], { rangePercent: 25, roundingStep: 4 })).toMatchObject({ low: 36, high: 60 });
    expect(estimate(shelf, [], { rangePercent: 0, roundingStep: 0.1 })).toMatchObject({ low: 48, high: 48 });
  });

  it('always contains the calculated price', () => {
    for (let area = 1; area <= 4200; area += 37) {
      for (const roundingStep of [1, 2, 5, 10]) {
        const { low, high, total } = estimate(times(area, crumb), [], { roundingStep, rangePercent: 8 });
        expect(low).toBeLessThanOrEqual(total);
        expect(high).toBeGreaterThanOrEqual(total);
      }
    }
  });

  it('raises a small load to the minimum charge and says so', () => {
    const result = estimate([crumb]);
    expect(result.lines.at(-1)).toEqual({ label: 'Raised to the minimum charge', detail: '', amount: 4 });
    expect(result).toMatchObject({ total: 20, low: 20, high: 25 });
  });

  it('keeps the low end at the minimum when the range or the rounding would go below it', () => {
    expect(estimate(times(150, crumb), [], { minimumCharge: 27 })).toMatchObject({ total: 28, low: 27, high: 35 });
    expect(estimate([crumb], [], { minimumCharge: 18, roundingStep: 5 })).toMatchObject({ low: 18, high: 20 });
  });
});

describe('empty and unusual content', () => {
  it('has no estimate for an empty load or an empty tier list', () => {
    expect(estimateLoad([], [], catalog())).toBeNull();
    expect(estimateLoad([crumb], [], { ...catalog(), tiers: [] })).toBeNull();
  });

  it('works with a single tier', () => {
    const content = { ...catalog(), tiers: [tier('Kiln share', 1, 30)] };
    expect(estimateLoad(times(900, crumb), [], content)).toMatchObject({ title: '3 x Kiln share', total: 90 });
  });
});

describe('money', () => {
  it.each([
    [48, 'USD', '$48'],
    [2.5, 'USD', '$2.50'],
    [1250, 'USD', '$1,250'],
    [40, 'CAD', '$40'],
    [40, 'GBP', '\u00a340'],
  ])('formats %d %s as %s', (value, currency, text) => {
    expect(formatMoney(value, currency)).toBe(text);
  });

  it('writes a range in words and collapses equal ends', () => {
    expect(formatRange(40, 55, 'USD')).toBe('$40 to $55');
    expect(formatRange(48, 48, 'USD')).toBe('$48');
  });
});
