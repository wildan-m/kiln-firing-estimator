import jsQR from 'jsqr';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingLink, readCampaign } from '../../src/links/booking.ts';
import { encodeQr, qrPath } from '../../src/links/qr.ts';
import { phoneType, textLink } from '../../src/links/text-message.ts';
import { readSession, saveSession } from '../../src/session.ts';
import { track } from '../../src/tracking.ts';
import { countOf, fill } from '../../src/wording.ts';
import { piece } from './fixtures.ts';

const PAGE = 'https://studio.test/';

describe('campaign values', () => {
  it('keeps campaign and click ids and nothing else', () => {
    expect(readCampaign('?utm_source=news&utm_medium=email&gclid=abc&email=someone&page=2&utm_term=')).toEqual({
      utm_source: 'news', utm_medium: 'email', gclid: 'abc',
    });
    expect(readCampaign('')).toEqual({});
  });

  it('decodes values and cuts very long ones', () => {
    expect(readCampaign('?utm_campaign=winter%20kiln%20%26%20glaze')).toEqual({ utm_campaign: 'winter kiln & glaze' });
    expect(readCampaign(`?utm_source=${'x'.repeat(500)}`).utm_source).toHaveLength(200);
  });
});

describe('booking link', () => {
  it('adds the service and the campaign, encoded', () => {
    expect(bookingLink('https://book.studio.test/firings', 'Half kiln & glaze', { utm_source: 'a b' }, PAGE))
      .toBe('https://book.studio.test/firings?service=Half%20kiln%20%26%20glaze&utm_source=a%20b');
  });

  it('keeps the query string and the hash staff typed', () => {
    expect(bookingLink('https://book.studio.test/f?studio=main%20room&flag#times', 'Rush', { gclid: '1' }, PAGE))
      .toBe('https://book.studio.test/f?studio=main%20room&flag&service=Rush&gclid=1#times');
  });

  it('never overwrites a value that is already in the address', () => {
    expect(bookingLink('https://book.studio.test/f?utm_source=site', '', { utm_source: 'news', utm_medium: 'email' }, PAGE))
      .toBe('https://book.studio.test/f?utm_source=site&utm_medium=email');
  });

  it('works with a page on the same site and with nothing to add', () => {
    expect(bookingLink('/booking', '', {}, PAGE)).toBe('https://studio.test/booking');
  });
});

describe('text message link', () => {
  const message = 'Price 2 x lamp base & lid?';
  const body = 'Price%202%20x%20lamp%20base%20%26%20lid%3F';

  it.each([
    ['ios', `sms:+18025550142&body=${body}`],
    ['android', `sms:+18025550142?body=${body}`],
    ['other', `sms:+18025550142?&body=${body}`],
  ] as const)('opens the message on %s', (phone, link) => {
    expect(textLink('+1 (802) 555-0142', message, phone)).toBe(link);
  });

  it('keeps a number without a country code as it is', () => {
    expect(textLink('802.555.0142', 'Hi', 'android')).toBe('sms:8025550142?body=Hi');
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0, 'other'],
    ['Mozilla/5.0 (Linux; Android 16; Pixel 9)', 5, 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, 'other'],
  ] as const)('recognises %s with %d touch points', (agent, touchPoints, phone) => {
    expect(phoneType(agent, touchPoints)).toBe(phone);
  });
});

describe('QR code', () => {
  /** Draws the grid with a quiet zone, four pixels per module, and reads it back with a separate decoder. */
  const scan = (grid: number[][]): string | undefined => {
    const scale = 4;
    const side = (grid.length + 8) * scale;
    const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
    grid.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (!dark) return;
        for (let dy = 0; dy < scale; dy += 1) {
          for (let dx = 0; dx < scale; dx += 1) {
            const start = (((y + 4) * scale + dy) * side + (x + 4) * scale + dx) * 4;
            pixels.fill(0, start, start + 3);
          }
        }
      });
    });
    return jsQR(pixels, side, side)?.data;
  };

  it.each([1, 14, 15, 26, 42, 62, 84, 106, 122, 152, 180, 213, 251, 287, 331, 362, 412, 450, 504, 560, 624, 666])(
    'can be read back with %d characters',
    (length) => {
      const text = 'sms:+18025550142?&body=Hi%20Fernhollow%2C%20can%20you%20price%20this%3F%20'.repeat(9).slice(0, length);
      const grid = encodeQr(text);
      expect(grid && scan(grid)).toBe(text);
    },
  );

  it('uses the smallest size that fits', () => {
    expect(encodeQr('x'.repeat(14))).toHaveLength(21);
    expect(encodeQr('x'.repeat(15))).toHaveLength(25);
  });

  it('gives up on text that is too long', () => {
    expect(encodeQr('x'.repeat(667))).toBeNull();
  });

  it('draws one path with a run per row', () => {
    expect(qrPath([[1, 1, 0], [0, 0, 1]])).toBe('M0 0h2v1h-2zM2 1h1v1h-1z');
  });
});

describe('session', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('keeps the load, extras and campaign for the visit', () => {
    saveSession({ load: ['mug', 'vase'], extras: ['rush'] });
    saveSession({ campaign: { utm_source: 'news' } });
    expect(readSession()).toEqual({ load: ['mug', 'vase'], extras: ['rush'], campaign: { utm_source: 'news' } });
  });

  it('starts empty when the stored text is damaged or storage is refused', () => {
    sessionStorage.setItem('kiln-estimator', '{broken');
    expect(readSession().load).toEqual([]);
    const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Quota');
    });
    expect(() => {
      saveSession({ load: ['mug'] });
    }).not.toThrow();
    refuse.mockRestore();
  });
});

describe('tracking', () => {
  it('pushes to the data layer and to gtag when it is there', () => {
    const page = window as { dataLayer?: unknown[]; gtag?: unknown };
    delete page.dataLayer;
    track('kiln_first_piece', { piece: 'mug' });
    expect(page.dataLayer).toEqual([{ event: 'kiln_first_piece', piece: 'mug' }]);
    const gtag = vi.fn();
    page.gtag = gtag;
    track('kiln_unknown_piece', { quantity: 2 });
    expect(gtag).toHaveBeenCalledWith('event', 'kiln_unknown_piece', { quantity: 2 });
    expect(page.dataLayer).toHaveLength(2);
    delete page.gtag;
  });
});

describe('wording', () => {
  it('fills in names and leaves unknown ones visible', () => {
    expect(fill('Choose "{service}" for {loads} loads {typo}', { service: 'Full kiln', loads: 2 })).toBe('Choose "Full kiln" for 2 loads {typo}');
    expect(fill('{constructor}', {})).toBe('{constructor}');
  });

  it('counts pieces in a sentence', () => {
    expect(countOf(1, piece('Large bowl'))).toBe('1 large bowl');
    expect(countOf(3, piece('Large bowl'))).toBe('3 large bowls');
  });
});
