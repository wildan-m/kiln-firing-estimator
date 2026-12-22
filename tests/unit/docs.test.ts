import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLLECTION_KEYS, COLLECTIONS, type Field } from '../../src/collections/schema.ts';
import { table } from './page.ts';

const read = (path: string): string => readFileSync(join(import.meta.dirname, '../..', path), 'utf8');
const TYPES = { text: 'Plain text', number: 'Number', option: 'Option', switch: 'Switch' };

/** The rows of the first table under a heading, as cells. */
function tableUnder(page: string, heading: string): string[][] {
  const [, section = ''] = page.split(`${heading}\n`);
  const rows = /(?:^\|.*\n)+/m.exec(section)?.[0].trim().split('\n') ?? [];
  return rows.slice(2).map((row) => row.split('|').slice(1, -1).map((cell) => cell.trim()));
}

describe('docs/webflow-setup.md', () => {
  const page = read('docs/webflow-setup.md');

  it.each(COLLECTION_KEYS)('lists the fields and types of %s as the reader and the CSV file have them', (key) => {
    const { title, fields } = COLLECTIONS[key];
    const documented = tableUnder(page, `### ${title} (\`${key}.csv\`)`);
    expect(documented.map(([name, type]) => [name, type])).toEqual((fields as readonly Field[]).map(({ name, type }) => [name, TYPES[type]]));
    expect(documented.map(([name]) => name)).toEqual(table(key).header);
  });

  it('names every choice of the option fields', () => {
    for (const key of COLLECTION_KEYS) {
      const documented = tableUnder(page, `### ${COLLECTIONS[key].title} (\`${key}.csv\`)`);
      for (const { name, options = [] } of COLLECTIONS[key].fields as readonly Field[]) {
        const use = documented.find(([field]) => field === name)?.[2];
        for (const option of options) expect(use, name).toContain(option);
      }
    }
  });
});

describe('docs/editing-prices.md', () => {
  it('points only to collections and fields that exist', () => {
    const rows = tableUnder(read('docs/editing-prices.md'), '## Where to change what');
    expect(rows.length).toBeGreaterThan(10);
    for (const [, collection, field = ''] of rows) {
      const found = Object.values(COLLECTIONS).find(({ title }) => title === collection);
      const names = (found?.fields as readonly Field[] | undefined)?.map(({ name }) => name) ?? [];
      for (const part of field.replace(/ \(.*\)/, '').split(', ')) {
        if (!/^(with|switched)/.test(part)) expect(names).toContain(part);
      }
    }
  });
});
