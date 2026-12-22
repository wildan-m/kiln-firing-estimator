import { describe, expect, it } from 'vitest';
import { parseAmount } from '../../src/collections/amount.ts';
import { attributeFor, COLLECTION_KEYS, COLLECTIONS, type Field } from '../../src/collections/schema.ts';
import { renderCollectionList } from '../../preview/collection-lists.ts';
import { parseCsv, readTable, writeTable } from '../../preview/csv.ts';
import { table } from './page.ts';

const fieldsOf = (key: (typeof COLLECTION_KEYS)[number]): readonly Field[] => COLLECTIONS[key].fields;

describe.each(COLLECTION_KEYS)('cms/%s.csv', (key) => {
  const { header, rows } = table(key);

  it('has exactly the fields of the schema, in order', () => {
    expect(header).toEqual(fieldsOf(key).map(({ name }) => name));
  });

  it('has a unique slug in every row', () => {
    const slugs = rows.map((row) => row.Slug);
    expect(new Set(slugs).size).toBe(rows.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('holds plain numbers, because the Webflow import refuses symbols and commas in a Number field', () => {
    for (const { name } of fieldsOf(key).filter(({ type }) => type === 'number')) {
      for (const row of rows) {
        expect(row[name]).toMatch(/^\d+(\.\d+)?$/);
        expect(parseAmount(row[name] ?? '')).toBe(Number(row[name]));
      }
    }
  });

  it('uses only the listed choices in option fields', () => {
    for (const { name, options = [] } of fieldsOf(key).filter(({ type }) => type === 'option')) {
      for (const row of rows) expect(options).toContain(row[name]);
    }
  });
});

describe('switch columns', () => {
  it('has both values in the Hidden column, which the import needs to map a Switch field', () => {
    expect(new Set(table('pieces').rows.map((row) => row.Hidden))).toEqual(new Set(['true', 'false']));
  });
});

describe('preview markup', () => {
  const page = (key: (typeof COLLECTION_KEYS)[number]): Element => {
    document.body.innerHTML = renderCollectionList(key, table(key).rows).markup;
    const list = document.body.firstElementChild;
    if (!list) throw new Error('Nothing rendered');
    return list;
  };

  it.each(COLLECTION_KEYS)('renders %s with the classes and roles Webflow publishes', (key) => {
    const list = page(key);
    expect(list.classList.contains('w-dyn-list')).toBe(true);
    expect(list.getAttribute('data-kiln-collection')).toBe(key);
    const items = list.querySelector(':scope > .w-dyn-items[role="list"]');
    expect(items?.querySelectorAll(':scope > .w-dyn-item[role="listitem"]')).toHaveLength(table(key).rows.length);
  });

  it.each(COLLECTION_KEYS)('binds every field of %s the reader uses to its attribute', (key) => {
    const row = page(key).querySelector('.w-dyn-item');
    const bound = fieldsOf(key).filter(({ unread, type }) => !unread && type !== 'switch');
    for (const { name } of bound) expect(row?.querySelector(`[${attributeFor(name)}]`), name).not.toBeNull();
  });

  it('shows the Webflow empty state for a list without rows', () => {
    const { markup } = renderCollectionList('pieces', []);
    expect(markup).toBe('<div data-kiln-collection="pieces" class="kiln-data w-dyn-list"><div class="w-dyn-empty"><div>No items found.</div></div></div>');
  });

  it('escapes what staff type', () => {
    document.body.innerHTML = renderCollectionList('pieces', [{ Name: '6" plate <b>&', Slug: 'p' }]).markup;
    expect(document.querySelector('.w-dyn-item > div')?.getAttribute('data-name')).toBe('6" plate <b>&');
  });
});

describe('CSV files', () => {
  it('survive a round trip', () => {
    for (const key of COLLECTION_KEYS) {
      const { header, rows } = table(key);
      expect(readTable(writeTable(header, rows))).toEqual({ header, rows });
    }
  });

  it('reads quotes, commas, line breaks, CRLF and a BOM', () => {
    expect(parseCsv('\ufeffa,b\r\n"1, ""one""","two\nlines"\r\n')).toEqual([['a', 'b'], ['1, "one"', 'two\nlines']]);
    expect(writeTable(['a'], [{ a: 'x "y", z' }])).toBe('a\n"x ""y"", z"\n');
  });
});
