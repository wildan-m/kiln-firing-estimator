import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLLECTION_KEYS, type CollectionKey } from '../../src/collections/schema.ts';
import { readCatalog } from '../../src/collections/read.ts';
import { ContentStore } from '../../preview/content.ts';
import { emptyRow, readForm, renderContentEditor } from '../../preview/pages/content-editor.ts';
import { renderHome } from '../../preview/pages/home.ts';

const committed = join(import.meta.dirname, '../../cms');
let working = '';
let store: ContentStore;

beforeEach(() => {
  working = mkdtempSync(join(tmpdir(), 'kiln-content-'));
  store = new ContentStore(committed, working);
});
afterEach(() => { rmSync(working, { recursive: true, force: true }); });

/** Shows the body of a rendered page. The head would only make happy-dom look for stylesheets. */
const show = (page: string): void => { document.body.innerHTML = page.replace(/^[\s\S]*<body>/, ''); };

/** The form as the browser would send it, with optional edits by input name. */
const submitted = (key: CollectionKey, edits: Record<string, string> = {}): URLSearchParams => {
  show(renderContentEditor(key, store, ''));
  const form = new URLSearchParams();
  // happy-dom does not apply checked and selected from parsed markup, so both are read from the attributes.
  for (const field of document.querySelectorAll<HTMLInputElement>('form input')) {
    if (field.type !== 'checkbox' || field.hasAttribute('checked')) form.append(field.name, field.value);
  }
  for (const field of document.querySelectorAll('form select')) {
    form.append(field.getAttribute('name') ?? '', field.querySelector('[selected]')?.textContent ?? '');
  }
  for (const [name, value] of Object.entries(edits)) form.set(name, value);
  return form;
};

describe('the content editor', () => {
  it.each(COLLECTION_KEYS)('saves %s unchanged when nothing was edited', (key) => {
    const { rows } = store.read(key);
    expect(readForm(key, submitted(key))).toEqual(rows);
    store.save(key, readForm(key, submitted(key)));
    expect(readdirSync(working)).toEqual([]);
  });

  it('writes edits to the working copy and leaves the committed file alone', () => {
    const before = readFileSync(join(committed, 'kiln-tiers.csv'), 'utf8');
    store.save('kiln-tiers', readForm('kiln-tiers', submitted('kiln-tiers', { '1.Price': '31.50' })));
    expect(store.read('kiln-tiers').rows[1]).toMatchObject({ Name: 'Half shelf', Price: '31.50' });
    expect(store.isEdited('kiln-tiers')).toBe(true);
    expect(readFileSync(join(committed, 'kiln-tiers.csv'), 'utf8')).toBe(before);
    store.reset();
    expect(store.read('kiln-tiers').rows[1]).toMatchObject({ Price: '28' });
  });

  it('removes a row and gives a new one a slug made from its name', () => {
    const form = submitted('extras', { remove: '0', '1.Slug': '', '1.Name': 'Cone 10, reduction' });
    expect(readForm('extras', form).map(({ Slug }) => Slug)).toEqual(['cone-10-reduction', 'rush']);
    expect(emptyRow('pieces')).toMatchObject({ Name: '', Hidden: 'false' });
  });

  it('keeps quotes, commas and angle brackets as typed', () => {
    const text = '"Quick", cheap & <b>bold</b>';
    store.save('extras', readForm('extras', submitted('extras', { '0.Description': text })));
    expect(store.read('extras').rows[0]?.Description).toBe(text);
    expect(readForm('extras', submitted('extras'))[0]?.Description).toBe(text);
  });
});

describe('the home page', () => {
  const page = (): string => renderHome(store.all(), '<script></script>', 'http://localhost:4310');
  const structuredData = (): Record<string, unknown> => {
    document.body.innerHTML = /<script type="application\/ld\+json">.*?<\/script>/s.exec(page())?.[0] ?? '';
    return JSON.parse(document.querySelector('script')?.textContent ?? '') as Record<string, unknown>;
  };

  it('publishes lists the estimator can read without a problem', () => {
    show(page());
    const { catalog, reports } = readCatalog();
    expect(catalog).not.toBeNull();
    expect(reports.flatMap(({ problems, notes }) => [...problems, ...notes])).toEqual([]);
  });

  it('shows the tier prices of the collection in its table and structured data', () => {
    expect(structuredData()).toMatchObject({ '@type': 'LocalBusiness', name: 'Fernhollow Clay Studio', priceRange: '$16 to $200' });
    store.save('kiln-tiers', readForm('kiln-tiers', submitted('kiln-tiers', { '4.Price': '260' })));
    expect(structuredData()).toMatchObject({ priceRange: '$16 to $260' });
    show(page());
    expect([...document.querySelectorAll('.prices .price')].map((cell) => cell.textContent)).toEqual(['$16', '$28', '$48', '$110', '$260']);
  });

  it('cannot be broken out of by a studio name with markup', () => {
    store.save('estimator-settings', readForm('estimator-settings', submitted('estimator-settings', { '0.Studio name': '</script><b>Clay</b>' })));
    expect(structuredData()).toMatchObject({ name: '</script><b>Clay</b>' });
    expect(page()).not.toContain('<b>Clay</b>');
  });
});
