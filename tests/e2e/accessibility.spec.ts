import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { typePieces } from './helpers.ts';

/** Everything axe finds, in one readable line per problem. */
async function scanPage(page: Page, leaveOut = ''): Promise<string[]> {
  // Entrances and hovers have to finish first, or axe measures colours halfway through a transition.
  await page.waitForFunction(() => document.getAnimations().every(({ playState, effect }) =>
    playState !== 'running' || effect?.getComputedTiming().iterations === Infinity));
  const axe = new AxeBuilder({ page });
  const { violations } = await (leaveOut ? axe.exclude(leaveOut) : axe).analyze();
  return violations.map(({ id, impact, nodes }) => `${impact ?? 'unknown'}: ${id} at ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
}

test('the home page is clean while empty, filled and asking for a photo', async ({ page }) => {
  await page.goto('/');
  expect(await scanPage(page)).toEqual([]);
  await typePieces(page, '3 large bowls, 4 mugs and a garden gnome');
  await page.getByText('Glaze firing').first().click();
  expect(await scanPage(page)).toEqual([]);
  await page.getByRole('button', { name: 'Text us a photo' }).first().click();
  expect(await scanPage(page)).toEqual([]);
});

test('the phone layout is clean', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await typePieces(page, '3 large bowls and a garden gnome');
  expect(await scanPage(page)).toEqual([]);
});

test('the phone view is clean around the page it frames', async ({ page }) => {
  await page.goto('/phone');
  expect(await scanPage(page, 'iframe')).toEqual([]);
});

for (const path of ['/?estimator-check', '/cms/pieces', '/cms/estimator-settings', '/booking?service=Half%20kiln%20firing&utm_source=newsletter']) {
  test(`${path} is clean`, async ({ page }) => {
    await page.goto(path);
    expect(await scanPage(page)).toEqual([]);
  });
}

for (const path of ['/', '/?estimator-check', '/cms/pieces', '/cms/kiln-tiers', '/cms/extras', '/cms/estimator-settings', '/booking?service=Half%20kiln%20firing']) {
  test(`${path} fits a phone without sideways scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const wider = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(wider).toBe(0);
  });
}
