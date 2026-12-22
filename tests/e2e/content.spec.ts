import { expect, test } from '@playwright/test';
import { ticket, typePieces } from './helpers.ts';

test.afterEach(async ({ page }) => {
  await page.goto('/cms');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('status')).toContainText('Reset.');
});

test('a price edited in the content editor changes the estimate', async ({ page }) => {
  await page.goto('/');
  await typePieces(page, '6 dinner plates');
  await expect(ticket(page)).toContainText('$95 to $125');

  await page.goto('/cms/kiln-tiers');
  await page.getByLabel('Price, Half kiln').fill('140');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toContainText('Saved.');

  await page.getByRole('link', { name: 'Open the page' }).click();
  await expect(ticket(page)).toContainText('Half kiln$140');
  await expect(ticket(page)).toContainText('$125 to $155');
  await expect(page.getByRole('row', { name: /^Half kiln/ })).toContainText('$140');
});

test('every text of the estimator follows the settings', async ({ page }) => {
  await page.goto('/cms/estimator-settings');
  await page.getByLabel('Booking button').fill('Pick a day');
  await page.getByLabel('Range percent').fill('20');
  await page.getByLabel('Show promo').uncheck();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.goto('/');
  await expect(page.getByText('Drop off on a Tuesday')).toHaveCount(0);
  await typePieces(page, '6 dinner plates');
  await expect(ticket(page)).toContainText('Give or take 20%');
  await expect(ticket(page).getByRole('link', { name: 'Pick a day' })).toBeVisible();
});

test('the content check names the row and the problem, and the rest keeps working', async ({ page }) => {
  await page.goto('/cms/pieces');
  await page.getByLabel('Shelf area, Dinner plate').fill('');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Open the content check' }).click();

  const check = page.getByRole('complementary', { name: 'Estimator content check' });
  await expect(check).toContainText('25 rows read from 4 collections. 1 problem to fix.');
  await expect(check).toContainText('Dinner plate: Shelf area is blank, so this piece is hidden.');
  await check.getByRole('button', { name: 'Close' }).click();

  await expect(page.getByRole('button', { name: 'Dinner plate' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mug. Add one' }).click();
  await expect(ticket(page)).toContainText('$20 to $25');
});

test('rows can be added and removed', async ({ page }) => {
  await page.goto('/cms/pieces');
  await page.getByRole('button', { name: 'Add a row' }).click();
  await page.getByLabel('Name, row 17').fill('Bird bath');
  await page.getByLabel('Shelf area, row 17').fill('220');
  await page.getByLabel('Height class, row 17').selectOption('Tall');
  await page.getByLabel('Surcharge, row 17').fill('6');
  await page.getByRole('button', { name: 'Remove Tumbler' }).click();
  await expect(page.getByRole('status')).toContainText('Row removed and saved.');

  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Tumbler' })).toHaveCount(0);
  await typePieces(page, 'a bird bath');
  await expect(ticket(page)).toContainText('1 x Bird bath');
});

test('reset brings the committed content back and stays on the tab', async ({ page }) => {
  await page.goto('/cms/extras');
  await page.getByLabel('Amount, Rush').fill('90');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('status')).toContainText('Saved.');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page).toHaveURL(/\/cms\/extras\?done=reset$/);
  await expect(page.getByLabel('Amount, Rush')).toHaveValue('25');
});

test('forms from another website are refused', async ({ request }) => {
  const response = await request.post('/cms/kiln-tiers', { headers: { origin: 'https://other-site.test' }, form: { '0.Price': '1' } });
  expect(response.status()).toBe(403);
});
