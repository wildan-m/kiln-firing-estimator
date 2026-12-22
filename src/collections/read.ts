import { nameKey } from '../entry/words.ts';
import { parseAmount } from './amount.ts';
import type { Catalog, CollectionReport, Extra, Piece, ReadResult, RowStatus, Settings, Tier } from './catalog.ts';
import { attributeFor, CHARGE_TYPES, COLLECTIONS, HEIGHT_CLASSES, ICONS, KILN_EFFECTS, type CollectionKey, type Field } from './schema.ts';

/** Webflow adds this class to an element whose conditional visibility rule is not met. */
const HIDDEN = '.w-condition-invisible';
const LIST_LIMIT = 100;

const holderOf = (row: Element, field: string): Element | null => {
  const attribute = attributeFor(field);
  return row.matches(`[${attribute}]`)
    ? row
    : row.querySelector(`[${attribute}], [data-field="${attribute.slice(5)}"]`);
};

/** Text of one field: from the bound attribute, or from a text element marked data-field. */
const textOf = (row: Element, field: string): string => {
  const holder = holderOf(row, field);
  return (holder?.getAttribute(attributeFor(field)) ?? (holder?.hasAttribute('data-field') ? holder.textContent : '')).trim();
};

const isHidden = (row: Element, field: string): boolean => Boolean(holderOf(row, field)?.closest(HIDDEN));

const either = (options: readonly string[]): string =>
  `${options.slice(0, -1).join(', ')} or ${options.at(-1) ?? ''}`;

/** Checks the fields of one row and writes every problem down in words. */
class RowCheck {
  readonly row: Element;
  readonly label: string;
  private readonly problems: string[];

  constructor(row: Element, label: string, problems: string[]) {
    this.row = row;
    this.label = label;
    this.problems = problems;
  }

  text(field: string): string {
    return isHidden(this.row, field) ? '' : textOf(this.row, field);
  }

  fail(reason: string, consequence: string): null {
    this.problems.push(`${this.label}: ${reason}, so ${consequence}.`);
    return null;
  }

  number(field: string, consequence: string, aboveZero = false): number | null {
    const raw = this.text(field);
    if (!raw) return this.fail(`${field} is blank`, consequence);
    const value = parseAmount(raw);
    if (value === null) return this.fail(`${field} "${raw}" is not a number`, consequence);
    if (value < 0) return this.fail(`${field} is ${value} and cannot be below 0`, consequence);
    if (aboveZero && value === 0) return this.fail(`${field} is 0 and has to be more than 0`, consequence);
    return value;
  }

  option(field: string, options: readonly string[], consequence: string): number | null {
    const raw = this.text(field);
    if (!raw) return this.fail(`${field} is blank`, consequence);
    const index = options.findIndex((option) => option.toLowerCase() === raw.toLowerCase());
    return index < 0 ? this.fail(`${field} "${raw}" is not ${either(options)}`, consequence) : index;
  }
}

/** Reads every row of one collection. The builder returns null when the row cannot be used. */
function readRows<T extends { slug: string; name: string }>(
  root: ParentNode,
  key: CollectionKey,
  build: (check: RowCheck, name: string, slug: string, report: CollectionReport) => T | null,
): { report: CollectionReport; items: T[] } {
  const { title, noun, fields } = COLLECTIONS[key];
  const report: CollectionReport = { title, rows: [], problems: [], notes: [] };
  const items: T[] = [];
  const lists = [...root.querySelectorAll(`[data-kiln-collection="${key}"]`)];
  if (!lists.length) report.problems.push(`No list marked data-kiln-collection="${key}" is on this page.`);

  for (const list of lists) {
    const rows = list.querySelectorAll('.w-dyn-item');
    if (rows.length >= LIST_LIMIT) {
      report.notes.push(`This list shows ${rows.length} rows, the most one Webflow list can show. Later rows need a second list.`);
    }
    for (const row of rows) {
      const name = textOf(row, 'Name');
      const label = name || `Row ${report.rows.length + 1}`;
      const slug = textOf(row, 'Slug') || nameKey(name);
      let status: RowStatus = 'skipped';
      const twin = items.find((item) => item.slug === slug);
      if (!name) {
        report.problems.push(`${label} has no name, so this ${noun} is hidden.`);
      } else if (isHidden(row, 'Name')) {
        status = 'hidden';
      } else if (twin) {
        report.problems.push(`${label}: Slug "${slug}" is already used by ${twin.name}, so this ${noun} is hidden.`);
      } else {
        const item = build(new RowCheck(row, label, report.problems), name, slug, report);
        if (item) {
          items.push(item);
          status = 'used';
        }
      }
      const values = (fields as readonly Field[])
        .filter((field) => !field.unread && field.type !== 'switch' && field.name !== 'Name')
        .map(({ name: field }) => `${field}: ${status !== 'hidden' && isHidden(row, field) ? 'switched off' : textOf(row, field) || 'blank'}`)
        .join('; ');
      report.rows.push({ label, status, values });
    }
  }
  if (lists.length && !report.rows.length) report.problems.push('The list is empty.');
  return { report, items };
}

const readPieces = (root: ParentNode): { report: CollectionReport; items: Piece[] } => {
  const names = new Map<string, string>();
  const hidden = 'this piece is hidden';
  return readRows(root, 'pieces', (check, name, slug, report) => {
    const area = check.number('Shelf area', hidden, true);
    const height = check.option('Height class', HEIGHT_CLASSES, hidden);
    const surcharge = check.number('Surcharge', hidden);
    if (area === null || height === null || surcharge === null) return null;

    const plural = check.text('Plural') || `${name}s`;
    const aliases = check.text('Aliases').split(/[,;\n]/).map((alias) => alias.trim()).filter(Boolean);
    for (const phrase of [name, plural, ...aliases]) {
      const owner = names.get(nameKey(phrase));
      if (!owner) names.set(nameKey(phrase), name);
      else if (owner !== name) report.notes.push(`"${phrase}" is listed for ${owner} and for ${name}. Typed text picks ${owner}.`);
    }
    const icon = check.text('Icon');
    if (!(ICONS as readonly string[]).includes(icon)) {
      report.notes.push(`${name}: Icon "${icon}" is not one of the drawings, so a plain pot is shown.`);
    }
    return { slug, name, plural, aliases, area, levels: height + 1, surcharge, icon };
  });
};

const readTiers = (root: ParentNode): { report: CollectionReport; items: Tier[] } => {
  const hidden = 'this tier is hidden';
  const { report, items } = readRows(root, 'kiln-tiers', (check, name, slug): Tier | null => {
    const shelves = check.number('Shelves', hidden, true);
    const price = check.number('Price', hidden);
    if (shelves === null || price === null) return null;
    return { slug, name, shelves, price, service: check.text('Booking service'), description: check.text('Description') };
  });
  items.sort((a, b) => a.shelves - b.shelves);
  items.forEach((tier, index) => {
    const smaller = items[index - 1];
    if (smaller && tier.price < smaller.price) {
      report.notes.push(`${tier.name} costs less than ${smaller.name}, which holds less. Check both prices.`);
    }
  });
  return { report, items };
};

const readExtras = (root: ParentNode): { report: CollectionReport; items: Extra[] } =>
  readRows(root, 'extras', (check, name, slug): Extra | null => {
    const type = check.option('Charge type', CHARGE_TYPES, 'this extra is hidden');
    const amount = check.number('Amount', 'this extra is hidden');
    if (type === null || amount === null) return null;
    const effect = KILN_EFFECTS.find((option) => option === check.text('Kiln effect')) ?? 'None';
    return { slug, name, percent: type === 0, amount, description: check.text('Description'), effect };
  });

/** Wording used only while the matching field in Estimator Settings is blank. */
const BUILT_IN: Record<string, string> = {
  'Booking button': 'Book',
  'Photo button': 'Text a photo',
  'Photo prompt': '"{piece}" is not on our price list yet.',
  'Photo message': '{pieces}',
};

const isCurrency = (code: string): boolean => {
  try {
    return Boolean(new Intl.NumberFormat('en-US', { style: 'currency', currency: code }));
  } catch {
    return false;
  }
};

const readSettings = (root: ParentNode): { report: CollectionReport; items: (Settings & { slug: string; name: string })[] } => {
  const { report, items } = readRows(root, 'estimator-settings', (check, name, slug, { notes }) => {
    const noPrices = 'the estimator cannot show prices';
    const shelfArea = check.number('Shelf area', noPrices, true);
    const shelvesPerKiln = check.number('Shelves per kiln', noPrices, true);
    const rangePercent = check.number('Range percent', 'prices show without a range') ?? 0;
    const roundingStep = check.number('Rounding step', 'prices are rounded to 1', true) ?? 1;
    const minimumCharge = check.number('Minimum charge', 'there is no minimum') ?? 0;

    const wording = (field: string): string => {
      const value = check.text(field);
      if (!value) notes.push(`${field} is blank, so ${BUILT_IN[field] ? 'a short built-in text is used' : 'that text is not shown'}.`);
      return value || (BUILT_IN[field] ?? '');
    };
    let currency = check.text('Currency code').toUpperCase();
    if (!isCurrency(currency)) {
      check.fail(`Currency code "${currency}" is not a three letter code like USD`, 'USD is used');
      currency = 'USD';
    }
    let bookingUrl = check.text('Booking URL');
    if (!/^(https?:\/\/[^\s/]|\/(?!\/))\S*$/i.test(bookingUrl)) {
      check.fail(bookingUrl ? `Booking URL "${bookingUrl}" does not start with https://` : 'Booking URL is blank', 'the booking button is hidden');
      bookingUrl = '';
    }
    let textNumber = check.text('Text number');
    if (textNumber.replace(/\D/g, '').length < 5) {
      check.fail(textNumber ? `Text number "${textNumber}" is not a phone number` : 'Text number is blank', 'the photo button is hidden');
      textNumber = '';
    }
    if (shelfArea === null || shelvesPerKiln === null) return null;
    return {
      slug, name, currency, shelfArea, shelvesPerKiln, rangePercent, roundingStep, minimumCharge, bookingUrl, textNumber,
      studio: check.text('Studio name') || document.title,
      promo: check.text('Promo text'),
      areaUnit: wording('Area unit'),
      bookingButton: wording('Booking button'),
      bookingLine: wording('Booking line'),
      loadsTitle: wording('Several loads title'),
      loadsLine: wording('Several loads line'),
      photoButton: wording('Photo button'),
      photoPrompt: wording('Photo prompt'),
      photoMessage: wording('Photo message'),
      entryHint: wording('Entry hint'),
      emptyMessage: wording('Empty message'),
      note: wording('Estimate note'),
    };
  });
  if (report.rows.length > 1) report.notes.push(`${report.rows.length} rows found. Only the first one is used.`);
  return { report, items };
};

/** Reads the four collection lists from the page. Bad rows are left out and reported, never thrown. */
export function readCatalog(root: ParentNode = document): ReadResult {
  const pieces = readPieces(root);
  const tiers = readTiers(root);
  const extras = readExtras(root);
  const settings = readSettings(root);
  const reports = [pieces, tiers, extras, settings].map(({ report }) => report);

  const [first] = settings.items;
  const largest = tiers.items.at(-1);
  if (first && largest && largest.shelves !== first.shelvesPerKiln) {
    tiers.report.notes.push(
      `The largest tier, ${largest.name}, holds ${largest.shelves} shelves but a kiln has ${first.shelvesPerKiln}. Bigger loads are priced as several of ${largest.name}.`,
    );
  }
  const catalog: Catalog | null = first && largest && pieces.items.length
    ? { pieces: pieces.items, tiers: tiers.items, extras: extras.items, settings: first }
    : null;
  return { catalog, reports };
}
