import type { CollectionReport, RowStatus } from '../collections/catalog.ts';
import { h } from './dom.ts';

const STATUS: Record<RowStatus, string> = { used: 'On the page', hidden: 'Switched off', skipped: 'Left out' };

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Staff view, opened with ?estimator-check: every row that was read and every problem in words. */
export function showContentCheck(reports: readonly CollectionReport[], setup: readonly string[]): void {
  const problems = [...setup, ...reports.flatMap((report) => report.problems)];
  const rows = reports.reduce((sum, report) => sum + report.rows.length, 0);
  const panel = h(
    'aside',
    { class: 'ke-check', 'aria-label': 'Estimator content check' },
    h('button', { type: 'button', class: 'ke-close', 'aria-label': 'Close', click: () => { panel.remove(); } }),
    h('h2', {}, 'Estimator content check'),
    h('p', {}, `${plural(rows, 'row')} read from ${plural(reports.length, 'collection')}. ${problems.length ? `${plural(problems.length, 'problem')} to fix.` : 'No problems found.'}`),
    problems.length > 0 && h('ul', { class: 'ke-problems' }, ...problems.map((problem) => h('li', {}, problem))),
    ...reports.map(({ title, rows: items, notes }) => h(
      'details',
      { open: true },
      h('summary', {}, `${title} (${items.length})`),
      ...notes.map((note) => h('p', { class: 'ke-hint' }, note)),
      h(
        'table',
        {},
        h('tbody', {}, ...items.map(({ label, status, values }) => h(
          'tr',
          { 'data-status': status },
          h('th', { scope: 'row' }, label),
          h('td', {}, STATUS[status]),
          h('td', {}, values),
        ))),
      ),
    )),
  );
  document.body.append(panel);
}
