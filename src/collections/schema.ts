/**
 * The four Webflow CMS collections, with the exact field names staff see in the Editor.
 * The reader, the CSV files, the local content editor and the setup guide are all checked against this file.
 */

export type FieldType = 'text' | 'number' | 'option' | 'switch';

export interface Field {
  readonly name: string;
  readonly type: FieldType;
  readonly options?: readonly string[];
  /** The field never reaches the widget: it only sorts the list or feeds the structured data embed. */
  readonly unread?: true;
}

export const HEIGHT_CLASSES = ['Short', 'Tall', 'Extra tall'] as const;
export const CHARGE_TYPES = ['Percent', 'Flat'] as const;
export const KILN_EFFECTS = ['None', 'Glaze', 'Heat'] as const;
export const ICONS = [
  'Mug', 'Tumbler', 'Bowl', 'Plate', 'Platter', 'Teapot', 'Pitcher', 'Jar',
  'Planter', 'Vase', 'Floor vase', 'Tile', 'Figurine', 'Pot',
] as const;

const text = (name: string): Field => ({ name, type: 'text' });
const number = (name: string): Field => ({ name, type: 'number' });
const toggle = (name: string): Field => ({ name, type: 'switch' });
const option = (name: string, options: readonly string[]): Field => ({ name, type: 'option', options });

export const COLLECTIONS = {
  pieces: {
    title: 'Pieces',
    noun: 'piece',
    fields: [
      text('Name'),
      text('Slug'),
      text('Plural'),
      text('Aliases'),
      number('Shelf area'),
      option('Height class', HEIGHT_CLASSES),
      number('Surcharge'),
      option('Icon', ICONS),
      { ...number('Order'), unread: true },
      toggle('Hidden'),
    ],
  },
  'kiln-tiers': {
    title: 'Kiln Tiers',
    noun: 'tier',
    fields: [
      text('Name'),
      text('Slug'),
      number('Shelves'),
      number('Price'),
      text('Booking service'),
      text('Description'),
    ],
  },
  extras: {
    title: 'Extras',
    noun: 'extra',
    fields: [
      text('Name'),
      text('Slug'),
      option('Charge type', CHARGE_TYPES),
      number('Amount'),
      text('Description'),
      option('Kiln effect', KILN_EFFECTS),
      { ...number('Order'), unread: true },
    ],
  },
  'estimator-settings': {
    title: 'Estimator Settings',
    noun: 'setting',
    fields: [
      text('Name'),
      text('Slug'),
      text('Studio name'),
      { ...text('Town'), unread: true },
      { ...text('Region'), unread: true },
      text('Currency code'),
      text('Area unit'),
      number('Shelf area'),
      number('Shelves per kiln'),
      number('Range percent'),
      number('Rounding step'),
      number('Minimum charge'),
      text('Promo text'),
      toggle('Show promo'),
      text('Booking URL'),
      text('Booking button'),
      text('Booking line'),
      text('Several loads title'),
      text('Several loads line'),
      text('Text number'),
      text('Photo button'),
      text('Photo prompt'),
      text('Photo message'),
      text('Entry hint'),
      text('Empty message'),
      text('Estimate note'),
    ],
  },
} as const satisfies Record<string, { title: string; noun: string; fields: readonly Field[] }>;

export type CollectionKey = keyof typeof COLLECTIONS;
export const COLLECTION_KEYS = Object.keys(COLLECTIONS) as CollectionKey[];

/** "Shelf area" is bound to the attribute data-shelf-area: lower case, words joined by hyphens. */
export const attributeFor = (fieldName: string): string =>
  `data-${fieldName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
