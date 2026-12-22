import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { start } from '../../src/estimator.ts';
import { publish, set } from './page.ts';

type Changes = Parameters<typeof publish>[0];

/** Puts the collections and the estimator on a fresh page. */
function open(changes: Changes = {}, address = '/'): void {
  history.replaceState(null, '', address);
  publish(changes);
  document.body.insertAdjacentHTML('afterbegin', '<div id="kiln-estimator"><h1>What will your firing cost?</h1></div>');
  start();
}

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
};
const textOf = (selector: string): string => (document.querySelector(selector)?.textContent ?? '').replace(/\s+/g, ' ').trim();
const button = (label: string): HTMLElement => find(`[aria-label^="${label}"]`);
const tap = (piece: string): void => { button(piece).click(); };
const type = (text: string): void => {
  find('#ke-entry').setAttribute('value', '');
  (find('#ke-entry') as HTMLInputElement).value = text;
  find('.ke-entry').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
};
const events = (): Record<string, unknown>[] => (window as { dataLayer?: Record<string, unknown>[] }).dataLayer ?? [];

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  delete (window as { dataLayer?: unknown }).dataLayer;
});
afterEach(() => { vi.useRealTimers(); });

describe('building an estimate', () => {
  it('keeps the heading and offers one tile for each piece', () => {
    open();
    expect(textOf('#kiln-estimator h1')).toBe('What will your firing cost?');
    expect(document.querySelectorAll('.ke-tile')).toHaveLength(15);
    expect(textOf('.ke-size')).toBe('Your kiln is empty. Tap a piece or type what you made.');
    expect(textOf('.ke-message')).toBe('Drop off on a Tuesday this month and we wax your foot rings for free.');
  });

  it('adds and removes pieces by tapping', () => {
    open();
    tap('Mug');
    tap('Mug');
    button('Add one more mug').click();
    expect(textOf('.ke-on .ke-count')).toBe('3');
    expect(textOf('.ke-ticket .ke-size')).toBe('Quarter shelf');
    expect(textOf('.ke-price')).toBe('$20 to $25');
    expect(textOf('.ke-lines')).toContain('Raised to the minimum charge$4');
    for (let count = 0; count < 3; count += 1) button('Remove one mug').click();
    expect(document.querySelector('.ke-on')).toBeNull();
    expect(document.querySelector('.ke-price')).toBeNull();
  });

  it('adds typed pieces and shows what is in the price', () => {
    open();
    type('3 large bowls and a teapot');
    expect(textOf('.ke-message')).toBe('Added 3 large bowls, 1 teapot.');
    expect(textOf('.ke-ticket .ke-size')).toBe('Full shelf');
    expect(textOf('.ke-price')).toBe('$50 to $65');
    expect(textOf('.ke-lines')).toContain('3 x Large bowl, 1 x Teapot');
    expect(find('[role="meter"]').getAttribute('aria-valuetext')).toBe('Full shelf, 0.7 of 5 shelves');
  });

  it('draws one pot in the kiln for each piece and dips them when glaze is chosen', () => {
    open();
    type('4 mugs, 2 dinner plates and a vase');
    expect(document.querySelectorAll('.ke-level use')).toHaveLength(7);
    find('.ke-extra input').click();
    expect(find('#kiln-estimator').classList.contains('ke-glaze')).toBe(true);
    expect(textOf('.ke-lines')).toContain('Glaze firing, 40%');
  });

  it('names the service and links to the booking page with the campaign', () => {
    open({}, '/?utm_source=newsletter&utm_campaign=winter');
    type('6 dinner plates');
    expect(textOf('.ke-stub p')).toBe('On the booking page, choose "Half kiln firing".');
    const link = 'https://fernhollow-clay.bookings.test/firings?studio=main&service=Half%20kiln%20firing&utm_source=newsletter&utm_campaign=winter';
    expect(find('.ke-stub a').getAttribute('href')).toBe(link);
    expect(find('.ke-bar a').getAttribute('href')).toBe(link);
  });

  it('keeps the campaign when the visitor comes back without it', () => {
    open({}, '/?utm_source=newsletter');
    open({}, '/');
    tap('Mug');
    expect(find('.ke-stub a').getAttribute('href')).toContain('utm_source=newsletter');
  });

  it('says how many kilns a very large load needs', () => {
    open();
    type('30 dinner plates');
    expect(textOf('.ke-ticket .ke-size')).toBe('More than one kiln load');
    expect(textOf('figcaption')).toMatch(/^Kiln 2 of 2: /);
    expect(textOf('.ke-stub p')).toBe('That is 2 kiln loads. Choose "Full kiln firing" and we will plan the dates with you.');
  });
});

describe('a piece without a price', () => {
  it('asks for a photo and keeps the piece out of the price', () => {
    open();
    type('2 mugs and a garden gnome');
    expect(textOf('.ke-message')).toBe('Added 2 mugs. We have not priced "garden gnome" yet. Text us a photo and we will reply with a price.Text us a photo');
    expect(textOf('.ke-unpriced p')).toBe('Not in this price: 1 x garden gnome');
    find('.ke-photo').click();
    expect(textOf('dialog blockquote')).toBe('Hi Fernhollow, can you price this for firing: 1 x garden gnome? Photo attached.');
    expect(document.querySelector('dialog .ke-qr path')).not.toBeNull();
  });

  it('can be left out again', () => {
    open();
    type('garden gnome');
    find('.ke-unpriced .ke-link').click();
    expect(document.querySelector('.ke-unpriced')).toBeNull();
    expect(textOf('.ke-message')).toMatch(/^Drop off on a Tuesday/);
  });

  it('shows typed text as text, never as markup', () => {
    open();
    type('<img src=x onerror=alert(1)>');
    expect(document.querySelector('.ke-message img, .ke-ticket img')).toBeNull();
    expect(textOf('.ke-message')).toContain('img src');
  });

  it('has no photo button when the text number is blank', () => {
    open({ 'estimator-settings': set('Estimator settings', 'Text number', '') });
    type('garden gnome');
    expect(textOf('.ke-message')).toContain('We have not priced "garden gnome" yet.');
    expect(document.querySelector('.ke-photo')).toBeNull();
  });
});

describe('content from the collections', () => {
  it('uses the price of the day for a load kept from an earlier page view', () => {
    open();
    type('6 dinner plates');
    expect(textOf('.ke-price')).toBe('$95 to $125');
    open({ 'kiln-tiers': set('Half kiln', 'Price', '130') });
    expect(textOf('.ke-price')).toBe('$115 to $145');
  });

  it('drops a kept piece that is no longer offered', () => {
    open();
    type('a teapot and a mug');
    open({ pieces: set('Teapot', 'Hidden', 'true') });
    expect(textOf('.ke-on .ke-count')).toBe('1');
    expect(document.querySelector('[aria-label^="Teapot"]')).toBeNull();
  });

  it.each([
    ['no settings', { 'estimator-settings': () => [] }],
    ['no tiers', { 'kiln-tiers': () => [] }],
    ['no pieces', { pieces: () => [] }],
  ] satisfies [string, Changes][])('says prices are being updated when there are %s', (_, changes) => {
    open(changes);
    expect(textOf('#kiln-estimator')).toBe('What will your firing cost?Our price list is being updated. Please contact the studio for a price.');
  });

  it('leaves a page without the estimator alone', () => {
    document.body.innerHTML = '<p>About us</p>';
    start();
    expect(document.body.innerHTML).toBe('<p>About us</p>');
  });

  it('builds once when the embed is on the page twice', () => {
    open();
    start();
    expect(document.querySelectorAll('.ke-entry')).toHaveLength(1);
  });

  it('survives a damaged session', () => {
    sessionStorage.setItem('kiln-estimator', '{"load":7,"extras":[null],"campaign":"x"}');
    open();
    expect(document.querySelectorAll('.ke-tile')).toHaveLength(15);
  });
});

describe('the content check', () => {
  it('stays away from visitors', () => {
    open();
    expect(document.querySelector('.ke-check')).toBeNull();
  });

  it('lists every row and explains every problem', () => {
    open({ pieces: set('Dinner plate', 'Shelf area', '') }, '/?estimator-check');
    expect(textOf('.ke-check p')).toBe('25 rows read from 4 collections. 1 problem to fix.');
    expect(textOf('.ke-problems')).toBe('Dinner plate: Shelf area is blank, so this piece is hidden.');
    expect(textOf('.ke-check tr[data-status="skipped"]')).toMatch(/^Dinner plateLeft out/);
    expect(textOf('.ke-check tr[data-status="hidden"]')).toMatch(/^Raku bowlSwitched off/);
  });

  it('works when nothing else does', () => {
    document.body.innerHTML = '';
    history.replaceState(null, '', '/?estimator-check');
    start();
    expect(textOf('.ke-problems')).toContain('No element with the ID kiln-estimator is on this page');
    expect(textOf('.ke-problems')).toContain('No list marked data-kiln-collection="pieces" is on this page.');
  });
});

describe('tracking', () => {
  it('reports each step once, with names and prices from the collections only', () => {
    open();
    type('6 dinner plates and Aunt Test Visitor 555-0199');
    vi.advanceTimersByTime(5000);
    find('.ke-stub a').addEventListener('click', (event) => { event.preventDefault(); });
    find('.ke-stub a').click();
    find('.ke-photo').click();
    expect(events()).toEqual([
      { event: 'kiln_first_piece', piece: 'dinner-plate', method: 'typed' },
      { event: 'kiln_unknown_piece', quantity: 1 },
      { event: 'kiln_estimate_shown', tier: 'half-kiln', loads: 1, low: 95, high: 125 },
      { event: 'kiln_booking_click', tier: 'half-kiln', loads: 1, low: 95, high: 125, service: 'Half kiln firing', placement: 'ticket' },
      { event: 'kiln_text_click', placement: 'qr' },
    ]);
    expect(JSON.stringify(events())).not.toMatch(/visitor|555/i);
  });

  it('waits until the load settles before it counts an estimate', () => {
    open();
    tap('Mug');
    vi.advanceTimersByTime(500);
    tap('Platter');
    vi.advanceTimersByTime(500);
    expect(events().filter(({ event }) => event === 'kiln_estimate_shown')).toHaveLength(0);
    vi.advanceTimersByTime(1000);
    expect(events().filter(({ event }) => event === 'kiln_estimate_shown')).toHaveLength(1);
  });
});

describe('the kiln drawing', () => {
  it('stands every post on a shelf, also beside a piece that cuts through the shelves', () => {
    open();
    type('2 floor vases, a planter and 3 mugs');
    const levels = [...document.querySelectorAll('.ke-level')].map((level) => {
      const numbers = (selector: string): number[] =>
        (level.querySelector(selector)?.getAttribute('d') ?? '').match(/(?<=M)[\d.]+|(?<=H)[\d.]+/g)?.map(Number) ?? [];
      return { posts: numbers('.ke-posts'), end: numbers('.ke-shelf')[1] ?? 0 };
    });
    expect(new Set(levels.map(({ end }) => end)).size).toBeGreaterThan(1);
    levels.forEach(({ posts, end }, index) => {
      for (const post of posts) {
        expect(post).toBeLessThan(end);
        expect(post).toBeLessThan(levels[index + 1]?.end ?? 0);
      }
    });
  });
});
