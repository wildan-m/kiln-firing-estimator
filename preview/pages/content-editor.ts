import { COLLECTION_KEYS, COLLECTIONS, type CollectionKey, type Field } from '../../src/collections/schema.ts';
import { isOn } from '../collection-lists.ts';
import type { ContentStore } from '../content.ts';
import type { Row } from '../csv.ts';
import { html, type Html } from '../html.ts';
import { renderPage } from './layout.ts';

const MESSAGES: Record<string, string> = {
  saved: 'Saved. The page uses the new content right away.',
  added: 'Saved, with a new row at the end.',
  removed: 'Row removed and saved.',
  reset: 'Reset. All four collections match the committed CSV files again.',
};

/** Webflow writes the slug from the name. The editor does the same, so it is not a column here. */
const editable = (key: CollectionKey): readonly Field[] => COLLECTIONS[key].fields.filter(({ name }) => name !== 'Slug');

/** Settings with a sentence or an address in them get two columns of room. */
const LONG = new Set(['Promo text', 'Booking URL', 'Booking line', 'Several loads line', 'Photo prompt', 'Photo message', 'Empty message', 'Estimate note']);

const NOTES: Record<CollectionKey, readonly [string, string][]> = {
  pieces: [
    ['Shelf area', 'Square inches one piece takes, with a gap around it.'],
    ['Height class', 'Short blocks one shelf level, Tall two, Extra tall three.'],
    ['Surcharge', 'Added for every piece of this kind. 0 for none.'],
    ['Aliases', 'Other words visitors type for the piece, with commas in between.'],
  ],
  'kiln-tiers': [
    ['Shelves', 'How many shelves this size holds. 0.5 is half a shelf.'],
    ['Price', 'Numbers only, without a currency sign.'],
    ['Booking service', 'The service visitors are told to choose on the booking page.'],
  ],
  extras: [
    ['Charge type', 'Percent is taken from size and surcharges together. Flat is a fixed fee.'],
    ['Amount', '40 is 40 percent or a fee of 40, depending on Charge type.'],
    ['Kiln effect', 'Glaze dips the pieces in the drawing. Heat makes the kiln glow hotter.'],
  ],
  'estimator-settings': [],
};

const nameOf = (row: Row, index: number): string => [row.Name, `row ${index + 1}`].find(Boolean) ?? '';

/** One input per field type, matching what Webflow offers for that type. */
function control(field: Field, index: number, row: Row, labelled: boolean): Html {
  const name = `${index}.${field.name}`;
  const value = row[field.name] ?? '';
  const label = labelled ? html`id="${name}"` : html`aria-label="${field.name}, ${nameOf(row, index)}"`;
  switch (field.type) {
    case 'switch':
      return html`<input type="checkbox" name="${name}" value="true" ${label} ${isOn(value) && 'checked'}>`;
    case 'option':
      return html`<select name="${name}" ${label}>${['', ...(field.options ?? [])].map((option) => html`<option ${option === value && 'selected'}>${option}</option>`)}</select>`;
    case 'number':
      // A number input would show a decimal comma on some computers, and Webflow only takes the point.
      return html`<input type="text" inputmode="decimal" pattern="-?\\d*\\.?\\d+" title="Numbers only, for instance 4.5" name="${name}" value="${value}" ${label}>`;
    case 'text':
      return html`<input type="text" name="${name}" value="${value}" ${label}>`;
  }
}

const slugInput = (index: number, row: Row): Html => html`<input type="hidden" name="${index}.Slug" value="${row.Slug ?? ''}">`;

const table = (key: CollectionKey, rows: readonly Row[]): Html => html`<div class="sheet"><table>
<thead><tr>${editable(key).map((field) => html`<th scope="col" data-type="${field.type}">${field.name}</th>`)}<th><span class="unseen">Remove</span></th></tr></thead>
<tbody>${rows.map((row, index) => html`
<tr>${editable(key).map((field) => html`<td data-type="${field.type}" data-field="${field.name}">${control(field, index, row, false)}</td>`)}
<td>${slugInput(index, row)}<button class="remove" name="remove" value="${index}" aria-label="Remove ${nameOf(row, index)}">Remove</button></td></tr>`)}
</tbody></table></div>`;

const settingsForm = (row: Row): Html => html`<div class="fields">${slugInput(0, row)}${editable('estimator-settings').map((field) => html`
<div data-type="${field.type}" ${LONG.has(field.name) && html`class="long"`}><label for="0.${field.name}">${field.name}</label>${control(field, 0, row, true)}</div>`)}
</div>`;

export function renderContentEditor(key: CollectionKey, store: ContentStore, done: string): string {
  const { rows } = store.read(key);
  const single = key === 'estimator-settings';
  const edited = COLLECTION_KEYS.filter((item) => store.isEdited(item)).map((item) => COLLECTIONS[item].title);

  return renderPage({
    title: `${COLLECTIONS[key].title} - local content editor`,
    style: 'office',
    body: html`<header>
  <h1>Local content editor</h1>
  <p>Stands in for the Webflow CMS on this computer. On the live site, staff edit the same fields in Webflow.</p>
  <nav aria-label="Pages"><a href="/">Open the page</a><a href="/?estimator-check">Open the content check</a></nav>
</header>
<nav class="tabs" aria-label="Collections">${COLLECTION_KEYS.map((item) => html`<a href="/cms/${item}" ${item === key && html`aria-current="page"`}>${COLLECTIONS[item].title}</a>`)}</nav>
<main>
<form method="post" action="/cms/${key}">
  <div class="actions">
    <button class="primary" name="action" value="save">Save</button>
    ${!single && html`<button name="action" value="add">Add a row</button>`}
    <button name="action" value="reset" formnovalidate>Reset</button>
    <p role="status">${MESSAGES[done] ?? (edited.length ? `Changed since the last reset: ${edited.join(', ')}.` : 'Nothing changed since the last reset.')}</p>
  </div>
  ${single ? settingsForm(rows[0] ?? {}) : table(key, rows)}
</form>
<dl class="notes">${NOTES[key].map(([field, note]) => html`<div><dt>${field}</dt><dd>${note}</dd></div>`)}</dl>
</main>`,
  });
}

const slugOf = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Turns the submitted form back into rows. Inputs are named "<row>.<field>", unticked switches are absent. */
export function readForm(key: CollectionKey, form: URLSearchParams): Row[] {
  const rows: Row[] = [];
  for (const name of form.keys()) {
    const index = Number(name.split('.', 1)[0]);
    if (!name.includes('.') || !Number.isInteger(index) || rows[index]) continue;
    const row = Object.fromEntries((COLLECTIONS[key].fields as readonly Field[]).map((field) => {
      const value = form.get(`${index}.${field.name}`)?.trim() ?? '';
      return [field.name, field.type === 'switch' ? String(isOn(value)) : value];
    }));
    row.Slug ||= slugOf(row.Name ?? '');
    rows[index] = row;
  }
  return rows.filter((_, index) => String(index) !== form.get('remove'));
}

export const emptyRow = (key: CollectionKey): Row =>
  Object.fromEntries((COLLECTIONS[key].fields as readonly Field[]).map(({ name, type }) => [name, type === 'switch' ? 'false' : '']));
