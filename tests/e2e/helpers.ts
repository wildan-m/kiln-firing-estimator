import type { Locator, Page } from '@playwright/test';

export async function typePieces(page: Page, text: string): Promise<void> {
  await page.getByLabel('Type your pieces').fill(text);
  await page.keyboard.press('Enter');
}

/** The line under the entry field. A live region repeats it for screen readers, so text alone would match twice. */
export const message = (page: Page): Locator => page.locator('.ke-message');

export const ticket = (page: Page): Locator => page.getByRole('region', { name: 'Your firing estimate' });

/** The bar that keeps price and booking in reach on small screens. */
export const bar = (page: Page): Locator => page.locator('.ke-bar');

/** Every request that leaves this computer. The page must never make one. */
export function watchHosts(page: Page): string[] {
  const others: string[] = [];
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (protocol.startsWith('http') && hostname !== 'localhost') others.push(request.url());
  });
  return others;
}
