import { describe, expect, it } from 'vitest';
import { parseAmount } from '../../src/collections/amount.ts';

describe('parseAmount', () => {
  it.each([
    ['48', 48],
    ['2.5', 2.5],
    ['$48.00', 48],
    ['$1,250.00', 1250],
    ['1,250', 1250],
    ['1,250,000', 1_250_000],
    ['1.250,50 EUR', 1250.5],
    ['1 250', 1250],
    ["1'250", 1250],
    ['2,5', 2.5],
    ['.5', 0.5],
    ['15%', 15],
    ['USD 40', 40],
    ['Rs. 500', 500],
    ['  12 ', 12],
    ['0', 0],
  ])('reads %j as %d', (raw, value) => {
    expect(parseAmount(raw)).toBe(value);
  });

  it.each([['-5'], ['-$5'], ['- 5']])('keeps the sign of %j', (raw) => {
    expect(parseAmount(raw)).toBe(-5);
  });

  it.each([[''], ['ask us'], ['12 or 14'], ['10-12'], ['4x4'], ['$'], ['1.2.3']])('finds no single number in %j', (raw) => {
    expect(parseAmount(raw)).toBeNull();
  });
});
