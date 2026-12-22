import { describe, expect, it } from 'vitest';
import type { CollectionReport, ReadResult } from '../../src/collections/catalog.ts';
import { readCatalog } from '../../src/collections/read.ts';
import { publish, set } from './page.ts';

const report = (result: ReadResult, title: string): CollectionReport => {
  const found = result.reports.find((item) => item.title === title);
  if (!found) throw new Error(`No report for ${title}`);
  return found;
};

const names = (items: readonly { name: string }[] | undefined): string[] => (items ?? []).map(({ name }) => name);

describe('a page with good content', () => {
  it('reads all four collections without a problem', () => {
    publish();
    const { catalog, reports } = readCatalog();
    expect(reports.flatMap(({ problems, notes }) => [...problems, ...notes])).toEqual([]);
    expect(catalog?.pieces).toHaveLength(15);
    expect(catalog?.pieces[3]).toEqual({
      slug: 'large-bowl', name: 'Large bowl', plural: 'Large bowls', aliases: ['serving bowl', 'salad bowl', 'mixing bowl', 'big bowl'],
      area: 90, levels: 1, surcharge: 2, icon: 'Bowl',
    });
    expect(names(catalog?.tiers)).toEqual(['Quarter shelf', 'Half shelf', 'Full shelf', 'Half kiln', 'Full kiln']);
    expect(catalog?.extras.map(({ slug, percent, amount, effect }) => [slug, percent, amount, effect])).toEqual([
      ['glaze-firing', true, 40, 'Glaze'],
      ['cone-10', true, 35, 'Heat'],
      ['rush', false, 25, 'None'],
    ]);
    expect(catalog?.settings).toMatchObject({
      studio: 'Fernhollow Clay Studio', shelfArea: 480, shelvesPerKiln: 5, bookingLine: 'On the booking page, choose "{service}".',
    });
  });

  it('turns height classes into shelf levels', () => {
    publish();
    const levels = Object.fromEntries((readCatalog().catalog?.pieces ?? []).map((piece) => [piece.name, piece.levels]));
    expect(levels).toMatchObject({ Mug: 1, Vase: 2, 'Floor vase': 3 });
  });
});

describe('fields that are blank or wrong', () => {
  it('leaves out a piece with a blank shelf area and says which one', () => {
    publish({ pieces: set('Dinner plate', 'Shelf area', '') });
    const result = readCatalog();
    expect(names(result.catalog?.pieces)).not.toContain('Dinner plate');
    expect(result.catalog?.pieces).toHaveLength(14);
    expect(report(result, 'Pieces').problems).toEqual(['Dinner plate: Shelf area is blank, so this piece is hidden.']);
    expect(report(result, 'Pieces').rows.find(({ label }) => label === 'Dinner plate')?.status).toBe('skipped');
  });

  it.each([
    ['Shelf area', 'huge', 'Mug: Shelf area "huge" is not a number, so this piece is hidden.'],
    ['Shelf area', '0', 'Mug: Shelf area is 0 and has to be more than 0, so this piece is hidden.'],
    ['Surcharge', '', 'Mug: Surcharge is blank, so this piece is hidden.'],
    ['Surcharge', '-2', 'Mug: Surcharge is -2 and cannot be below 0, so this piece is hidden.'],
    ['Height class', 'Giant', 'Mug: Height class "Giant" is not Short, Tall or Extra tall, so this piece is hidden.'],
    ['Height class', '', 'Mug: Height class is blank, so this piece is hidden.'],
  ])('explains %s = %j', (field, value, message) => {
    publish({ pieces: set('Mug', field, value) });
    expect(report(readCatalog(), 'Pieces').problems).toEqual([message]);
  });

  it('reports every problem of a row at once', () => {
    publish({ pieces: (rows) => set('Mug', 'Surcharge', '')(set('Mug', 'Shelf area', '?')(rows) ?? rows) });
    expect(report(readCatalog(), 'Pieces').problems).toHaveLength(2);
  });

  it('leaves out a tier without a price and an extra with an unknown charge type', () => {
    publish({ 'kiln-tiers': set('Half shelf', 'Price', ''), extras: set('Rush', 'Charge type', 'Fixed') });
    const result = readCatalog();
    expect(names(result.catalog?.tiers)).not.toContain('Half shelf');
    expect(report(result, 'Kiln Tiers').problems).toEqual(['Half shelf: Price is blank, so this tier is hidden.']);
    expect(report(result, 'Extras').problems).toEqual(['Rush: Charge type "Fixed" is not Percent or Flat, so this extra is hidden.']);
  });

  it('accepts currency symbols, thousands separators and percent signs in number fields', () => {
    publish({
      'kiln-tiers': set('Full kiln', 'Price', '$1,200.00'),
      extras: set('Glaze firing', 'Amount', '40%'),
      pieces: set('Mug', 'Shelf area', '20 sq in'),
    });
    const { catalog, reports } = readCatalog();
    expect(reports.flatMap(({ problems }) => problems)).toEqual([]);
    expect(catalog?.tiers.at(-1)?.price).toBe(1200);
    expect(catalog?.extras[0]?.amount).toBe(40);
    expect(catalog?.pieces[0]?.area).toBe(20);
  });

  it('shows a row without a name by its position', () => {
    publish({ pieces: set('Tumbler', 'Name', '') });
    expect(report(readCatalog(), 'Pieces').problems).toEqual(['Row 2 has no name, so this piece is hidden.']);
  });

  it('treats a missing attribute like a blank field', () => {
    publish();
    document.querySelector('[data-name="Mug"]')?.removeAttribute('data-surcharge');
    expect(report(readCatalog(), 'Pieces').problems).toEqual(['Mug: Surcharge is blank, so this piece is hidden.']);
  });
});

describe('hidden rows', () => {
  it('leaves out a row whose Hidden switch is on without calling it a problem', () => {
    publish();
    const result = readCatalog();
    expect(names(result.catalog?.pieces)).not.toContain('Raku bowl');
    const row = report(result, 'Pieces').rows.find(({ label }) => label === 'Raku bowl');
    expect(row?.status).toBe('hidden');
    expect(row?.values).toContain('Shelf area: 36');
  });

  it('reads the promo text only while its switch is on', () => {
    publish();
    expect(readCatalog().catalog?.settings.promo).toContain('Tuesday');
    publish({ 'estimator-settings': set('Estimator settings', 'Show promo', 'false') });
    const result = readCatalog();
    expect(result.catalog?.settings.promo).toBe('');
    expect(report(result, 'Estimator Settings').rows[0]?.values).toContain('Promo text: switched off');
  });
});

describe('duplicates', () => {
  it('uses the first of two rows with the same slug', () => {
    publish({ pieces: set('Vase', 'Slug', 'mug') });
    const result = readCatalog();
    expect(names(result.catalog?.pieces)).not.toContain('Vase');
    expect(report(result, 'Pieces').problems).toEqual(['Vase: Slug "mug" is already used by Mug, so this piece is hidden.']);
  });

  it('notes an alias that stands for two pieces', () => {
    publish({ pieces: set('Large bowl', 'Aliases', 'salad bowl, bowl') });
    const result = readCatalog();
    expect(names(result.catalog?.pieces)).toContain('Large bowl');
    expect(report(result, 'Pieces').notes).toEqual(['"bowl" is listed for Small bowl and for Large bowl. Typed text picks Small bowl.']);
  });
});

describe('lists', () => {
  it.each(['pieces', 'kiln-tiers', 'estimator-settings'] as const)('has no catalogue when %s is empty', (key) => {
    publish({ [key]: () => [] });
    const { catalog, reports } = readCatalog();
    expect(catalog).toBeNull();
    expect(reports.flatMap(({ problems }) => problems)).toEqual(['The list is empty.']);
  });

  it('still works when there are no extras', () => {
    publish({ extras: () => [] });
    expect(readCatalog().catalog?.extras).toEqual([]);
  });

  it('names the missing list when it is not on the page', () => {
    publish();
    document.querySelector('[data-kiln-collection="kiln-tiers"]')?.remove();
    const result = readCatalog();
    expect(result.catalog).toBeNull();
    expect(report(result, 'Kiln Tiers').problems).toEqual(['No list marked data-kiln-collection="kiln-tiers" is on this page.']);
  });

  it('joins two lists of the same collection and flags a list that is full', () => {
    const many = (from: number, count: number) => Array.from({ length: count }, (_, index) => ({
      Name: `Piece ${from + index}`, Slug: `piece-${from + index}`, 'Shelf area': '10', 'Height class': 'Short', Surcharge: '0', Icon: 'Pot',
    }));
    publish({ pieces: () => many(1, 130) });
    const first = document.querySelector('[data-kiln-collection="pieces"]');
    const second = first?.cloneNode(true) as Element;
    second.querySelectorAll('.w-dyn-item').forEach((item, index) => {
      const data = item.firstElementChild;
      if (index >= 30) item.remove();
      data?.setAttribute('data-name', `Piece ${101 + index}`);
      data?.setAttribute('data-slug', `piece-${101 + index}`);
    });
    first?.after(second);
    const result = readCatalog();
    expect(result.catalog?.pieces).toHaveLength(130);
    expect(report(result, 'Pieces').notes[0]).toMatch(/^This list shows 100 rows/);
  });

  it('reads a value from a bound text element when an attribute cannot be bound', () => {
    publish();
    const data = document.querySelector('[data-name="Mug"]');
    data?.removeAttribute('data-height-class');
    data?.insertAdjacentHTML('beforeend', '<div data-field="height-class"> Tall </div>');
    expect(readCatalog().catalog?.pieces[0]?.levels).toBe(2);
  });
});

describe('settings', () => {
  const change = (field: string, value: string): ReadResult => {
    publish({ 'estimator-settings': set('Estimator settings', field, value) });
    return readCatalog();
  };

  it('cannot price anything without the shelf area', () => {
    const result = change('Shelf area', '');
    expect(result.catalog).toBeNull();
    expect(report(result, 'Estimator Settings').problems).toEqual([
      'Estimator settings: Shelf area is blank, so the estimator cannot show prices.',
    ]);
  });

  it.each([
    ['Range percent', '', { rangePercent: 0 }, 'Range percent is blank, so prices show without a range.'],
    ['Rounding step', '0', { roundingStep: 1 }, 'Rounding step is 0 and has to be more than 0, so prices are rounded to 1.'],
    ['Minimum charge', '', { minimumCharge: 0 }, 'Minimum charge is blank, so there is no minimum.'],
    ['Currency code', 'dollars', { currency: 'USD' }, 'Currency code "DOLLARS" is not a three letter code like USD, so USD is used.'],
    ['Booking URL', 'javascript:alert(1)', { bookingUrl: '' }, 'Booking URL "javascript:alert(1)" does not start with https://, so the booking button is hidden.'],
    ['Booking URL', 'book.studio.test', { bookingUrl: '' }, 'Booking URL "book.studio.test" does not start with https://, so the booking button is hidden.'],
    ['Text number', '', { textNumber: '' }, 'Text number is blank, so "Text us a photo" is hidden.'],
  ])('keeps going when %s is %j', (field, value, expected, message) => {
    const result = change(field, value);
    expect(result.catalog?.settings).toMatchObject(expected);
    expect(report(result, 'Estimator Settings').problems).toEqual([`Estimator settings: ${message}`]);
  });

  it('uses a short built-in text while a needed wording is blank', () => {
    const result = change('Booking button', '');
    expect(result.catalog?.settings.bookingButton).toBe('Book');
    expect(report(result, 'Estimator Settings').notes).toEqual(['Booking button is blank, so a short built-in text is used.']);
  });

  it('uses the first row when there are several', () => {
    publish({ 'estimator-settings': (rows) => [...rows, { ...rows[0], Name: 'Old settings', Slug: 'old', 'Range percent': '50' }] });
    const result = readCatalog();
    expect(result.catalog?.settings.rangePercent).toBe(10);
    expect(report(result, 'Estimator Settings').notes).toEqual(['2 rows found. Only the first one is used.']);
  });
});

describe('tiers', () => {
  it('sorts tiers by size whatever the order of the list', () => {
    publish({ 'kiln-tiers': (rows) => rows.reverse() });
    expect(names(readCatalog().catalog?.tiers).at(0)).toBe('Quarter shelf');
  });

  it('notes a bigger tier that costs less than a smaller one', () => {
    publish({ 'kiln-tiers': set('Half kiln', 'Price', '11') });
    expect(report(readCatalog(), 'Kiln Tiers').notes).toEqual(['Half kiln costs less than Full shelf, which holds less. Check both prices.']);
  });

  it('notes a largest tier that is not a full kiln', () => {
    publish({ 'kiln-tiers': set('Full kiln', 'Price', '') });
    expect(report(readCatalog(), 'Kiln Tiers').notes).toEqual([
      'The largest tier, Half kiln, holds 2.5 shelves but a kiln has 5. Bigger loads are priced as several of Half kiln.',
    ]);
  });
});
