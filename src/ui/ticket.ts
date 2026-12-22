import type { Catalog } from '../collections/catalog.ts';
import type { Estimate } from '../pricing/estimate.ts';
import { formatMoney, formatRange } from '../pricing/money.ts';
import { filled, h } from './dom.ts';

export interface Unpriced {
  text: string;
  quantity: number;
}

export interface Ticket {
  element: HTMLElement;
  update(estimate: Estimate | null, bookingHref: string, unpriced: readonly Unpriced[]): void;
}

const row = (label: string, amount: string, detail = '', kind = ''): HTMLElement =>
  h('div', { class: kind }, h('dt', {}, label, detail && h('small', {}, detail)), h('dd', {}, amount));

/** The firing ticket: price range, what is in it, and the way to the booking page. */
export function createTicket(
  { tiers, settings }: Catalog,
  onBook: () => void,
  photoButton: () => HTMLElement,
  forget: () => void,
): Ticket {
  const element = h('section', { class: 'ke-ticket', 'aria-label': 'Your firing estimate' });
  const { currency, note, emptyMessage, areaUnit } = settings;
  const money = (value: number): string => formatMoney(value, currency);

  const blank = (): Node[] => [
    h('p', { class: 'ke-size' }, emptyMessage),
    h('dl', { class: 'ke-lines' }, ...tiers.map((tier) => row(tier.name, money(tier.price), tier.description))),
    ...(note ? [h('p', { class: 'ke-note' }, note)] : []),
  ];

  const priced = (estimate: Estimate): Node[] => {
    const { title, low, high, lines, roomLeft } = estimate;
    return [
      h('p', { class: 'ke-size' }, title),
      h('p', { class: 'ke-price' }, formatRange(low, high, currency)),
      ...(note ? [h('p', { class: 'ke-note' }, note)] : []),
      h('h3', {}, 'What is in this price'),
      h(
        'dl',
        { class: 'ke-lines' },
        ...lines.map(({ label, detail, amount }) => row(label, money(amount), detail)),
        row(
          settings.rangePercent ? `Give or take ${settings.rangePercent}%` : 'Estimate',
          formatRange(low, high, currency),
          `Rounded to ${money(settings.roundingStep)}`,
          'ke-sum',
        ),
      ),
      ...(roomLeft >= 1 ? [h('p', { class: 'ke-note' }, `${roomLeft} ${areaUnit} of shelf space left at this price.`)] : []),
    ];
  };

  return {
    element,
    update(estimate, bookingHref, unpriced) {
      const wording = estimate && estimate.loads > 1 ? settings.loadsLine : settings.bookingLine;
      element.replaceChildren(
        ...(estimate ? priced(estimate) : blank()),
        ...(unpriced.length
          ? [h(
              'div',
              { class: 'ke-unpriced' },
              h(
                'p',
                {},
                `Not in this price: ${unpriced.map(({ text, quantity }) => `${quantity} x ${text}`).join(', ')}. `,
                h('button', { type: 'button', class: 'ke-link', click: forget }, 'Leave out'),
              ),
              settings.textNumber && photoButton(),
            )]
          : []),
        ...(estimate && bookingHref
          ? [h(
              'div',
              { class: 'ke-stub' },
              wording && h('p', {}, ...filled(wording, { service: estimate.service, loads: estimate.loads, tier: estimate.title })),
              h('a', { class: 'ke-button', href: bookingHref, click: onBook }, settings.bookingButton),
            )]
          : []),
      );
    },
  };
}
