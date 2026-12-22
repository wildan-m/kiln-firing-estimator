import type { Piece } from '../collections/catalog.ts';
import { fold, nameKey } from './words.ts';

export interface Entry {
  found: { piece: Piece; quantity: number }[];
  /** Words that name no piece in the collection, as typed. */
  unknown: { text: string; quantity: number }[];
}

const MOST_AT_ONCE = 999;

const UNITS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const MULTIPLES = new Map([['couple', 2], ['pair', 2], ['pairs', 2], ['few', 3], ['dozen', 12], ['dozens', 12], ['hundred', 100]]);

/** Words people put before a piece name that say nothing about the piece. */
const FILLER = new Set('i ive have got we need want would like to fire firing please also about around maybe my our the some of set sets more another x is are there'.split(' '));
/** Everything after one of these describes the piece: "mugs for my sister". */
const TAIL = new Set('for with from in on that which by about to as'.split(' '));

/** Reads typed text such as "3 large bowls and a teapot" against the names, plurals and aliases of the pieces. */
export function parseEntry(text: string, pieces: readonly Piece[]): Entry {
  const names = new Map<string, Piece>();
  for (const piece of pieces) {
    for (const phrase of [piece.name, piece.plural, ...piece.aliases]) {
      const key = nameKey(phrase);
      if (key && !names.has(key)) names.set(key, piece);
    }
  }

  const entry: Entry = { found: [], unknown: [] };
  let words: string[] = [];
  let quantity: number | null = null;
  const named = (): boolean => words.some((word) => !FILLER.has(word));

  const finish = (): void => {
    const count = Math.min(MOST_AT_ONCE, Math.ceil(quantity ?? 1));
    const tail = words.findIndex((word, index) => index > 0 && TAIL.has(word));
    const phrase = tail > 0 ? words.slice(0, tail) : words;
    while (FILLER.has(phrase.at(-1) ?? '')) phrase.pop();
    quantity = null;
    words = [];
    if (!count) return;

    // The piece is the last thing named, so the longest ending that is a known name wins: "blue coffee mugs".
    for (let start = 0; start < phrase.length; start += 1) {
      const piece = names.get(nameKey(phrase.slice(start)));
      if (piece) {
        const known = entry.found.find((item) => item.piece === piece);
        if (known) known.quantity += count;
        else entry.found.push({ piece, quantity: count });
        return;
      }
    }
    const first = phrase.findIndex((word) => !FILLER.has(word));
    if (first >= 0) entry.unknown.push({ text: phrase.slice(first).join(' '), quantity: count });
  };

  const tokens = fold(text)
    .replace(/\n/g, ',')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    // Sizes such as 10in, 8 inch, 20 cm or 4x4 describe a piece and are not quantities.
    .replace(/\d+x\d+|\d+(\.\d+)?(in\b|\s*("|inch(es)?\b|cm\b|mm\b))/g, ' ')
    .replace(/[(:]\s*(\d+)\s*\)?/g, ' x $1 ')
    .replace(/[-_()]/g, ' ')
    .match(/\d+|[a-z]+|[^\sa-z\d]/g) ?? [];

  tokens.forEach((token, index) => {
    const unit = UNITS.indexOf(token);
    const ten = TENS.indexOf(token);
    const value = /^\d/.test(token) ? Number(token) : unit >= 0 ? unit : ten >= 0 ? (ten + 2) * 10 : null;
    const multiple = MULTIPLES.get(token);
    const next = tokens[index + 1] ?? '';

    if (value !== null && named() && (tokens[index - 1] === 'x' || !/[a-z\d]/.test(next))) {
      // The number follows the piece: "mugs x 3" or "mugs 3, bowls 2".
      if (words.at(-1) === 'x') words.pop();
      quantity = value;
      finish();
    } else if (value !== null || multiple || token === 'a' || token === 'an') {
      if (named()) finish();
      words = [];
      if (multiple) quantity = (quantity ?? 1) * multiple;
      else if (value === null) quantity ??= 1;
      else quantity = value + (ten < 0 && value < 10 && TENS.includes(tokens[index - 1] ?? '') ? (quantity ?? 0) : 0);
    } else if (token === 'half' && !words.length) {
      quantity = 0.5;
    } else if (/^(and|plus|then|or)$/.test(token) || !/[a-z]/.test(token)) {
      finish();
    } else {
      words.push(token);
    }
  });
  finish();

  if (!entry.found.length && !entry.unknown.length && text.trim()) {
    entry.unknown.push({ text: text.trim(), quantity: 1 });
  }
  return entry;
}
