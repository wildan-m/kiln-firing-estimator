import { attributeFor, COLLECTIONS, type CollectionKey, type Field } from '../src/collections/schema.ts';
import type { Row } from './csv.ts';
import { html, Html } from './html.ts';

/** The most rows one Webflow collection list shows on a page. */
const LIST_LIMIT = 100;

export const isOn = (value: string | undefined): boolean => /^(true|yes|on|1)$/i.test((value ?? '').trim());

const byOrder = (a: Row, b: Row): number => (Number(a.Order) || 0) - (Number(b.Order) || 0);

const attributes = (fields: readonly Field[], row: Row): Html =>
  new Html(fields.map(({ name }) => html` ${attributeFor(name)}="${row[name] ?? ''}"`.markup).join(''));

/** The element that carries the bound attributes. Webflow adds w-condition-invisible when its visibility rule is not met. */
function dataElement(key: CollectionKey, row: Row): Html {
  const bound = (COLLECTIONS[key].fields as readonly Field[]).filter((field) => !field.unread && field.type !== 'switch');
  if (key === 'estimator-settings') {
    const promo = bound.filter(({ name }) => name === 'Promo text');
    const rest = bound.filter(({ name }) => name !== 'Promo text');
    return html`<div${attributes(rest, row)} class="kiln-row"><div${attributes(promo, row)} class="kiln-promo${isOn(row['Show promo']) ? '' : ' w-condition-invisible'}"></div></div>`;
  }
  return html`<div${attributes(bound, row)} class="kiln-row${isOn(row.Hidden) ? ' w-condition-invisible' : ''}"></div>`;
}

/** Renders one collection the way Webflow publishes a collection list, including its empty state. */
export function renderCollectionList(key: CollectionKey, rows: readonly Row[]): Html {
  const items = [...rows].sort(byOrder).slice(0, LIST_LIMIT);
  const content = items.length
    ? html`<div role="list" class="kiln-items w-dyn-items">${items.map((row) => html`<div role="listitem" class="kiln-item w-dyn-item">${dataElement(key, row)}</div>`)}</div>`
    : html`<div class="w-dyn-empty"><div>No items found.</div></div>`;
  return html`<div data-kiln-collection="${key}" class="kiln-data w-dyn-list">${content}</div>`;
}
