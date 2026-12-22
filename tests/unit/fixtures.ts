import type { Catalog, Extra, Piece, Settings, Tier } from '../../src/collections/catalog.ts';

export const piece = (name: string, overrides: Partial<Piece> = {}): Piece => ({
  slug: name.toLowerCase().replaceAll(' ', '-'),
  name,
  plural: `${name}s`,
  aliases: [],
  area: 20,
  levels: 1,
  surcharge: 0,
  icon: 'Pot',
  ...overrides,
});

export const tier = (name: string, shelves: number, price: number, service = `${name} firing`): Tier => ({
  slug: name.toLowerCase().replaceAll(' ', '-'),
  name,
  shelves,
  price,
  service,
  description: '',
});

export const extra = (name: string, amount: number, percent: boolean): Extra => ({
  slug: name.toLowerCase().replaceAll(' ', '-'),
  name,
  percent,
  amount,
  description: '',
  effect: 'None',
});

export const settings = (overrides: Partial<Settings> = {}): Settings => ({
  studio: 'Test Studio',
  currency: 'USD',
  areaUnit: 'sq in',
  shelfArea: 400,
  shelvesPerKiln: 5,
  rangePercent: 10,
  roundingStep: 5,
  minimumCharge: 20,
  promo: '',
  bookingUrl: 'https://book.studio.test/firings',
  bookingButton: 'Check firing dates',
  bookingLine: 'Choose "{service}".',
  loadsTitle: 'More than one kiln load',
  loadsLine: 'Choose "{service}" and tell us it is {loads} loads.',
  textNumber: '+1 802 555 0142',
  photoButton: 'Text us a photo',
  photoPrompt: 'We have not priced "{piece}" yet.',
  photoMessage: 'Can you price {pieces}?',
  entryHint: '',
  emptyMessage: '',
  note: '',
  ...overrides,
});

/** Five shelves of 400 sq in: easy numbers to check by hand. */
export const catalog = (overrides: Partial<Settings> = {}): Catalog => ({
  pieces: [],
  tiers: [
    tier('Quarter shelf', 0.25, 16, 'Shared shelf firing'),
    tier('Half shelf', 0.5, 28, 'Shared shelf firing'),
    tier('Full shelf', 1, 48),
    tier('Half kiln', 2.5, 110),
    tier('Full kiln', 5, 200),
  ],
  extras: [],
  settings: settings(overrides),
});
