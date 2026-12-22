import { describe, expect, it } from 'vitest';
import { parseEntry } from '../../src/entry/parse.ts';
import { piece } from './fixtures.ts';

const pieces = [
  piece('Mug', { aliases: ['cup', 'coffee mug'] }),
  piece('Small bowl', { aliases: ['bowl', 'cereal bowl'] }),
  piece('Large bowl', { aliases: ['serving bowl', 'salad bowl'] }),
  piece('Dinner plate', { aliases: ['plate'] }),
  piece('Teapot'),
  piece('Vase'),
  piece('Lidded jar', { aliases: ['cookie jar'] }),
  piece('Dish', { plural: 'Dishes' }),
  piece('Knife rest', { plural: 'Knife rests' }),
  piece('Wolf', { plural: 'Wolves' }),
  piece('Planter', { aliases: ['flowerpot'] }),
  piece('Tile'),
];

const read = (text: string): string => {
  const { found, unknown } = parseEntry(text, pieces);
  return [
    ...found.map((item) => `${item.quantity} ${item.piece.name}`),
    ...unknown.map((item) => `${item.quantity} ?${item.text}`),
  ].join(', ');
};

describe('quantities', () => {
  it.each([
    ['3 mugs', '3 Mug'],
    ['three mugs', '3 Mug'],
    ['mug', '1 Mug'],
    ['a mug', '1 Mug'],
    ['twelve tiles', '12 Tile'],
    ['twenty four tiles', '24 Tile'],
    ['twenty-four tiles', '24 Tile'],
    ['thirty tiles', '30 Tile'],
    ['1,000 tiles', '999 Tile'],
    ['a dozen mugs', '12 Mug'],
    ['half a dozen mugs', '6 Mug'],
    ['two dozen mugs', '24 Mug'],
    ['a couple of vases', '2 Vase'],
    ['a pair of vases', '2 Vase'],
    ['a few mugs', '3 Mug'],
    ['a hundred tiles', '100 Tile'],
    ['3x mugs', '3 Mug'],
    ['3 x mugs', '3 Mug'],
    ['x3 mugs', '3 Mug'],
    ['mugs x 3', '3 Mug'],
    ['mugs x3', '3 Mug'],
    ['mugs (3)', '3 Mug'],
    ['mugs: 3', '3 Mug'],
    ['mugs 3', '3 Mug'],
    ['0 mugs, 2 vases', '2 Vase'],
    ['0 mugs', ''],
    ['1.5 mugs', '2 Mug'],
    ['2 mugs. 3 vases.', '2 Mug, 3 Vase'],
    ['mugs 3, vases 2', '3 Mug, 2 Vase'],
  ])('reads %j as %s', (text, expected) => {
    expect(read(text)).toBe(expected);
  });
});

describe('names, plurals and aliases', () => {
  it.each([
    ['LARGE BOWLS', '1 Large bowl'],
    ['bowls', '1 Small bowl'],
    ['2 salad bowls', '2 Large bowl'],
    ['2 dishes', '2 Dish'],
    ['2 wolves', '2 Wolf'],
    ['2 cookie jars', '2 Lidded jar'],
    ['tea pots', '1 Teapot'],
    ['2 flower pots', '2 Planter'],
    ['2 flower-pots', '2 Planter'],
    ['my blue coffee mugs', '1 Mug'],
    ['mugs for my sister', '1 Mug'],
    ['6 10in dinner plates', '6 Dinner plate'],
    ['6 10 inch plates', '6 Dinner plate'],
    ['4 4x4 tiles', '4 Tile'],
    ['set of 4 mugs', '4 Mug'],
  ])('reads %j as %s', (text, expected) => {
    expect(read(text)).toBe(expected);
  });
});

describe('several pieces in one line', () => {
  it.each([
    ['3 large bowls and a teapot', '3 Large bowl, 1 Teapot'],
    ['2 mugs, 3 plates, 1 vase', '2 Mug, 3 Dinner plate, 1 Vase'],
    ['2 mugs 3 plates', '2 Mug, 3 Dinner plate'],
    ['mug x 2, bowl x 3', '2 Mug, 3 Small bowl'],
    ['mug x2 bowl x3', '2 Mug, 3 Small bowl'],
    ['mugs (2) bowls (3)', '2 Mug, 3 Small bowl'],
    ['a mug a bowl & a vase', '1 Mug, 1 Small bowl, 1 Vase'],
    ['2 mugs + 2 cups', '4 Mug'],
    ['I have 3 mugs and some tiles please', '3 Mug, 1 Tile'],
    ['mugs\nplates\nvase', '1 Mug, 1 Dinner plate, 1 Vase'],
    ['3 or 4 mugs.', '4 Mug'],
  ])('reads %j as %s', (text, expected) => {
    expect(read(text)).toBe(expected);
  });
});

describe('pieces that are not in the collection', () => {
  it.each([
    ['a lamp base', '1 ?lamp base'],
    ['2 mugs and three lamp bases', '2 Mug, 3 ?lamp bases'],
    ['mug rack', '1 ?mug rack'],
    ['constructor', '1 ?constructor'],
    ['\u043a\u0440\u0443\u0436\u043a\u0430', '1 ?\u043a\u0440\u0443\u0436\u043a\u0430'],
  ])('reads %j as %s', (text, expected) => {
    expect(read(text)).toBe(expected);
  });

  it.each([
    ['a large bowl with a lid', '1 Large bowl'],
    ['a mug with two handles and 3 vases', '1 Mug, 3 Vase'],
    ['2 plates for a friend, a teapot', '2 Dinner plate, 1 Teapot'],
    ['how much does it cost to fire 3 mugs', '3 Mug'],
    ['price for 3 mugs', '3 Mug'],
    ['quote for a teapot please', '1 Teapot'],
    ['a garden gnome with a very long hat, 2 lamp bases', '1 ?garden gnome, 2 ?lamp bases'],
    ['a dish with 2 cups for tea', '1 Dish, 2 Mug'],
    ['mugs for my sister x 3', '3 Mug'],
    ['a vase in 2 parts', '1 Vase'],
  ])('takes the words around the pieces in %j for what they are', (text, expected) => {
    expect(read(text)).toBe(expected);
  });

  it('shortens very long text it cannot place', () => {
    const [item] = parseEntry('x'.repeat(500), pieces).unknown;
    expect(item?.text).toBe(`${'x'.repeat(57)}...`);
  });

  it('finds nothing in blank text', () => {
    expect(parseEntry('   ', pieces)).toEqual({ found: [], unknown: [] });
  });
});
