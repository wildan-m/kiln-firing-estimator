import type { Catalog, Extra, Piece } from './collections/catalog.ts';
import { readCatalog } from './collections/read.ts';
import { parseEntry } from './entry/parse.ts';
import { bookingLink, readCampaign } from './links/booking.ts';
import { phoneType, textLink } from './links/text-message.ts';
import { estimateLoad, type Estimate } from './pricing/estimate.ts';
import { formatMoney, formatRange } from './pricing/money.ts';
import { readSession, saveSession } from './session.ts';
import { track } from './tracking.ts';
import { showContentCheck } from './ui/content-check.ts';
import { drawn, h } from './ui/dom.ts';
import { DRAWING_SHEET } from './ui/drawings.ts';
import { createKiln } from './ui/kiln.ts';
import { openPhotoDialog } from './ui/photo-dialog.ts';
import { createTicket, type Unpriced } from './ui/ticket.ts';
import { createTiles } from './ui/tiles.ts';
import { countOf, fill } from './wording.ts';

/** How long the load has to stay the same before it counts as an estimate somebody looked at. */
const SETTLED = 1200;

const MOUNT = 'kiln-estimator';

/** Reads the collections and fills the div with the ID kiln-estimator. The rest of the page is never touched. */
export function start(): void {
  const mount = document.getElementById(MOUNT);
  const { catalog, reports } = readCatalog();
  const query = new URLSearchParams(location.search);

  const campaign = readCampaign(location.search);
  if (Object.keys(campaign).length) saveSession({ campaign });
  if (query.has('estimator-check')) {
    showContentCheck(reports, mount ? [] : [`No element with the ID ${MOUNT} is on this page, so the estimator has no place to show.`]);
  }
  // A second embed on the same page finds the work done.
  if (!mount || mount.classList.contains('ke')) return;
  mount.classList.add('ke');
  if (catalog) build(mount, catalog);
  else mount.append(h('p', { class: 'ke-closed' }, 'Our price list is being updated. Please contact the studio for a price.'));
}

function build(mount: HTMLElement, catalog: Catalog): void {
  const { pieces, extras, settings } = catalog;
  const saved = readSession();
  let load = saved.load.flatMap((slug) => pieces.find((piece) => piece.slug === slug) ?? []);
  const chosen = new Set(extras.filter(({ slug }) => saved.extras.includes(slug)));
  let unpriced: Unpriced[] = [];
  let settled = 0;
  let reported = '';

  const estimateNow = (): Estimate | null => estimateLoad(load, extras.filter((extra) => chosen.has(extra)), catalog);
  const details = ({ tier, loads, low, high }: Estimate): Record<string, string | number> => ({ tier: tier.slug, loads, low, high });

  const onBook = (placement: string) => (): void => {
    const estimate = estimateNow();
    if (estimate) track('kiln_booking_click', { ...details(estimate), service: estimate.service, placement });
  };

  /** On a phone a link that opens the message, elsewhere a button that opens the QR code. */
  function photoButton(): HTMLElement {
    const phone = phoneType(navigator.userAgent, navigator.maxTouchPoints);
    const message = fill(settings.photoMessage, { pieces: unpriced.map(({ text, quantity }) => `${quantity} x ${text}`).join(', ') });
    const link = textLink(settings.textNumber, message, phone);
    if (phone !== 'other' || matchMedia('(max-width: 640px)').matches) {
      return h('a', { class: 'ke-photo', href: link, click: () => { track('kiln_text_click', { placement: 'link' }); } }, settings.photoButton);
    }
    return h('button', {
      type: 'button',
      class: 'ke-photo',
      click: () => {
        track('kiln_text_click', { placement: 'qr' });
        openPhotoDialog(settings, link, message);
      },
    }, settings.photoButton);
  }

  const status = h('p', { class: 'ke-hidden', role: 'status' });
  const message = h('div', { class: 'ke-message' });
  const showMessage = (kind: string, ...content: (Node | string)[]): void => {
    message.className = `ke-message ke-${kind}`;
    message.replaceChildren(...content);
  };
  const showPromo = (): void => { showMessage('promo', ...(settings.promo ? [settings.promo] : [])); };

  const put = (piece: Piece, quantity: number, method: string): void => {
    if (!load.length) track('kiln_first_piece', { piece: piece.slug, method });
    load = [...load, ...Array.from({ length: quantity }, () => piece)];
  };
  const tap = (piece: Piece): void => {
    put(piece, 1, 'tap');
    showPromo();
    update();
  };
  const takeOut = (piece: Piece): void => {
    load = load.toSpliced(load.lastIndexOf(piece), 1);
    update();
  };

  const input = h('input', { id: 'ke-entry', type: 'text', autocomplete: 'off', enterkeyhint: 'done', placeholder: settings.entryHint });
  const entry = h(
    'form',
    {
      class: 'ke-entry',
      submit: (event) => {
        event.preventDefault();
        const { found, unknown } = parseEntry(input.value, pieces);
        if (!found.length && !unknown.length) return;
        for (const { piece, quantity } of found) put(piece, quantity, 'typed');
        input.value = '';

        const added = found.length ? `Added ${found.map(({ piece, quantity }) => countOf(quantity, piece)).join(', ')}.` : '';
        if (unknown.length) {
          track('kiln_unknown_piece', { quantity: unknown.length });
          unpriced = [...unpriced, ...unknown];
          const prompt = `${added} ${fill(settings.photoPrompt, { piece: unknown.map(({ text }) => text).join(', ') })}`.trim();
          showMessage('ask', h('p', {}, prompt), ...(settings.textNumber ? [photoButton()] : []));
          update(prompt);
        } else {
          showMessage('added', added);
          update(added);
        }
      },
    },
    h('label', { class: 'ke-hidden', for: 'ke-entry' }, 'Type your pieces'),
    input,
    h('button', { class: 'ke-button' }, 'Add'),
  );

  const tiles = createTiles(pieces, tap, takeOut);
  /** The button just used is about to disappear. Focus moves to the first tile without scrolling the page. */
  const refocus = (): void => tiles.element.querySelector('button')?.focus({ preventScroll: true });
  const kiln = createKiln(catalog, () => {
    load = [];
    unpriced = [];
    showPromo();
    update('The kiln is empty.');
    refocus();
  });
  const ticket = createTicket(catalog, onBook('ticket'), photoButton, () => {
    unpriced = [];
    showPromo();
    update();
    refocus();
  });

  const extraBoxes = extras.map((extra: Extra) => h(
    'label',
    { class: 'ke-extra' },
    h('input', {
      type: 'checkbox',
      checked: chosen.has(extra),
      change: () => {
        if (!chosen.delete(extra)) chosen.add(extra);
        update();
      },
    }),
    h('span', {}, extra.name, h('small', {}, extra.description)),
    h('b', {}, extra.percent ? `+${extra.amount}%` : `+${formatMoney(extra.amount, settings.currency)}`),
  ));

  const barText = h('p');
  const barLink = h('a', { class: 'ke-button', click: onBook('bar') }, settings.bookingButton);
  const bar = h('div', { class: 'ke-bar' }, h('i', { class: 'ke-level-mark' }), barText, barLink);

  function update(announce = ''): void {
    const estimate = estimateNow();
    const href = estimate && settings.bookingUrl
      ? bookingLink(settings.bookingUrl, estimate.service, readSession().campaign, location.href)
      : '';
    tiles.update(load);
    mount.style.setProperty('--ke-fill', String(kiln.update(load, estimate)));
    ticket.update(estimate, href, unpriced);
    for (const effect of ['Glaze', 'Heat']) {
      mount.classList.toggle(`ke-${effect.toLowerCase()}`, extras.some((extra) => extra.effect === effect && chosen.has(extra)));
    }

    bar.hidden = !estimate;
    if (estimate) {
      const price = formatRange(estimate.low, estimate.high, settings.currency);
      barText.replaceChildren(estimate.title, h('strong', {}, price));
      barLink.hidden = !href;
      if (href) barLink.setAttribute('href', href);
      status.textContent = `${announce} ${estimate.title}, ${price}.`.trim();
    } else {
      status.textContent = announce;
    }

    saveSession({ load: load.map(({ slug }) => slug), extras: [...chosen].map(({ slug }) => slug) });
    clearTimeout(settled);
    settled = window.setTimeout(() => {
      const summary = estimate ? JSON.stringify(details(estimate)) : '';
      if (estimate && summary !== reported) track('kiln_estimate_shown', details(estimate));
      reported = summary;
    }, SETTLED);
  }

  const intro = h('div', { class: 'ke-intro' }, ...mount.childNodes);
  mount.replaceChildren(
    drawn(`<svg class="ke-hidden" aria-hidden="true">${DRAWING_SHEET}</svg>`),
    h('div', { class: 'ke-body' }, h(
      'div',
      { class: 'ke-grid' },
      h(
        'div',
        { class: 'ke-inputs' },
        intro, entry, message, tiles.element,
        extras.length > 0 && h('fieldset', { class: 'ke-extras' }, h('legend', { class: 'ke-hidden' }, 'Extras'), ...extraBoxes),
      ),
      kiln.element,
      ticket.element,
    )),
    bar,
    status,
  );
  showPromo();
  update();
}
