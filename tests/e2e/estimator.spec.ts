import { devices, expect, test, type Locator } from '@playwright/test';
import jsQR from 'jsqr';
import { bar, message, ticket, typePieces, watchHosts } from './helpers.ts';

/** Reads a QR code the way a phone camera does: from the pixels on the screen. */
async function scan(code: Locator): Promise<string | undefined> {
  const picture = (await code.screenshot()).toString('base64');
  const { data, width, height } = await code.page().evaluate(async (source) => {
    const image = new Image();
    image.src = `data:image/png;base64,${source}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d');
    context?.drawImage(image, 0, 0);
    const pixels = context?.getImageData(0, 0, image.width, image.height);
    return { data: [...(pixels?.data ?? [])], width: image.width, height: image.height };
  }, picture);
  return jsQR(Uint8ClampedArray.from(data), width, height)?.data;
}

test('builds an estimate by tapping and typing', async ({ page }) => {
  const others = watchHosts(page);
  const problems: string[] = [];
  page.on('pageerror', ({ message }) => problems.push(message));
  await page.goto('/');
  await expect(ticket(page)).toContainText('Your kiln is empty');

  await page.getByRole('button', { name: 'Dinner plate. Add one' }).click();
  await page.getByRole('button', { name: 'Add one more dinner plate' }).click();
  await expect(ticket(page)).toContainText('Half shelf');
  await expect(ticket(page)).toContainText('$25 to $35');

  await typePieces(page, '3 large bowls, a teapot and six mugs');
  await expect(message(page)).toHaveText('Added 3 large bowls, 1 teapot, 6 mugs.');
  await expect(page.getByRole('status')).toHaveText('Added 3 large bowls, 1 teapot, 6 mugs. Half kiln, $105 to $135.');
  await expect(page.getByRole('meter', { name: 'Kiln meter' })).toHaveAttribute('aria-valuetext', 'Half kiln, 1.4 of 5 shelves');
  await expect(ticket(page)).toContainText('$105 to $135');

  await page.getByText('Glaze firing').first().click();
  await expect(ticket(page)).toContainText('Glaze firing, 40%');
  await expect(ticket(page)).toContainText('$145 to $185');

  await page.getByRole('button', { name: 'Empty the kiln' }).click();
  await expect(ticket(page)).toContainText('Your kiln is empty');
  expect(problems).toEqual([]);
  expect(others).toEqual([]);
});

test('can be used with the keyboard alone', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Type your pieces').focus();
  await page.keyboard.type('2 mugs');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Mug, 2 in the kiln' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Remove one mug' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Mug, 1 in the kiln' })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Mug. Add one' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Empty the kiln' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Mug. Add one' })).toBeFocused();
});

test('turns a piece without a price into a text message by QR code', async ({ page }) => {
  await page.goto('/');
  await typePieces(page, '2 mugs and a garden gnome');
  await expect(message(page)).toContainText('Added 2 mugs. We have not priced "garden gnome" yet.');
  await page.getByRole('button', { name: 'Text us a photo' }).first().click();

  const dialog = page.getByRole('dialog', { name: 'Text us a photo' });
  await expect(dialog).toBeVisible();
  const words = 'Hi Fernhollow, can you price this for firing: 1 x garden gnome? Photo attached.';
  await expect(dialog).toContainText(words);
  expect(await scan(dialog.getByRole('img', { name: 'QR code' }))).toBe(`sms:+18025550142?&body=${encodeURIComponent(words)}`);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('hands the service and the campaign to the booking page', async ({ page }) => {
  await page.goto('/?utm_source=newsletter&utm_campaign=winter&gclid=test-click-1&coupon=no');
  await page.goto('/');
  await typePieces(page, '6 dinner plates');
  await expect(ticket(page)).toContainText('On the booking page, choose "Half kiln firing".');
  await ticket(page).getByRole('link', { name: 'Check firing dates' }).click();

  await expect(page).toHaveURL('/booking?studio=main&service=Half%20kiln%20firing&utm_source=newsletter&utm_campaign=winter&gclid=test-click-1');
  await expect(page.getByRole('listitem').filter({ hasText: 'From the estimate' })).toContainText('Half kiln firing');
  await expect(page.getByRole('row', { name: 'utm_source newsletter' })).toBeVisible();

  await page.getByRole('link', { name: 'Back to the estimate' }).click();
  await expect(ticket(page)).toContainText('$95 to $125');
});

test('reports the actions to the tag manager without typed text', async ({ page }) => {
  await page.goto('/');
  await typePieces(page, '6 dinner plates and a letter to Test Visitor');
  await expect.poll(() => page.evaluate(() => (window as { dataLayer?: { event: string }[] }).dataLayer?.map(({ event }) => event)))
    .toEqual(['kiln_first_piece', 'kiln_unknown_piece', 'kiln_estimate_shown']);
  expect(await page.evaluate(() => JSON.stringify((window as { dataLayer?: unknown }).dataLayer))).not.toContain('Visitor');
});

test.describe('on a phone', () => {
  const { userAgent, isMobile, hasTouch } = devices['Pixel 7'];
  test.use({ userAgent, isMobile, hasTouch, viewport: { width: 390, height: 844 } });

  test('keeps the price in reach and opens the messages app directly', async ({ page }) => {
    await page.goto('/');
    await typePieces(page, '3 large bowls and a garden gnome');
    const link = page.getByRole('link', { name: 'Text us a photo' }).first();
    await expect(link).toHaveAttribute('href', /^sms:\+18025550142\?body=Hi%20Fernhollow/);

    await expect(bar(page).getByText('$45 to $60')).toBeInViewport();
    await expect(bar(page).getByRole('link', { name: 'Check firing dates' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
