import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLLECTION_KEYS, type CollectionKey } from '../../src/collections/schema.ts';
import { renderCollectionList } from '../../preview/collection-lists.ts';
import { readTable, type Row } from '../../preview/csv.ts';

export const table = (key: CollectionKey): { header: string[]; rows: Row[] } =>
  readTable(readFileSync(join(import.meta.dirname, '../../cms', `${key}.csv`), 'utf8'));

type Change = (rows: Row[]) => Row[] | undefined;

/** Puts the committed collections on the page as Webflow publishes them, after optional edits. */
export function publish(changes: Partial<Record<CollectionKey, Change>> = {}): void {
  document.body.innerHTML = COLLECTION_KEYS.map((key) => {
    const { rows } = table(key);
    return renderCollectionList(key, changes[key]?.(rows) ?? rows).markup;
  }).join('');
}

/** Sets one field of one row, found by name. */
export const set = (name: string, field: string, value: string): Change => (rows) => {
  const row = rows.find((item) => item.Name === name);
  if (!row) throw new Error(`No row called ${name}`);
  row[field] = value;
  return rows;
};
