/** Lower case, accents removed, so "Café crème" and "cafe creme" compare equal. */
export const fold = (text: string): string =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g, '');

/** Rough singular form. Both sides of a comparison go through it, so it only has to be consistent. */
const singular = (word: string): string =>
  word.replace(/(ch|sh|x|ss|z)es$/, '$1').replace(/ies$/, 'y').replace(/([^su])s$/, '$1');

/** Key used to compare piece names: "Flower pots", "flowerpot" and "flower-pot" share one key. */
export const nameKey = (words: string | readonly string[]): string =>
  (typeof words === 'string' ? fold(words).split(/[^a-z0-9]+/) : words).map(singular).join('');
