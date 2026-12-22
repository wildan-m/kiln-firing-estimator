import { describe, expect, it } from 'vitest';
import type { Piece } from '../../src/collections/catalog.ts';
import { arrange, DEPTH, lastKiln, type Arrangement } from '../../src/ui/arrange.ts';
import { piece } from './fixtures.ts';

const SHELF = 400;
const SHELVES = 5;
const mug = piece('Mug', { area: 20 });
const plate = piece('Plate', { area: 100 });
const vase = piece('Vase', { area: 40, levels: 2 });
const floorVase = piece('Floor vase', { area: 100, levels: 3 });

const times = (count: number, item: Piece): Piece[] => Array.from({ length: count }, () => item);
const place = (load: Piece[]): Arrangement => arrange(load, SHELF, SHELVES);
const levels = (load: Piece[]): number[] => place(load).placed.map(({ level }) => level);

describe('arrange', () => {
  it('fills the bottom shelf before the next one', () => {
    expect(levels(times(4, plate))).toEqual([0, 0, 0, 0]);
    expect(levels(times(5, plate))).toEqual([0, 0, 0, 0, 1]);
    expect(new Set(levels(times(20, mug)))).toEqual(new Set([0]));
    expect(levels(times(21, mug)).at(-1)).toBe(1);
  });

  it('moves short pieces to the right as the shelf fills and keeps them on the shelf', () => {
    const { placed } = place(times(20, mug));
    placed.forEach(({ x, width }, index) => {
      expect(x).toBeGreaterThanOrEqual(index ? (placed[index - 1]?.x ?? 0) : 0);
      expect(x + width).toBeLessThanOrEqual(1 + 1e-9);
    });
    expect((placed.at(-1)?.x ?? 0) + (placed.at(-1)?.width ?? 0)).toBeCloseTo(1);
  });

  it('stands tall pieces at the right and cuts the shelves they pass through', () => {
    const { placed, reach } = place([floorVase, mug]);
    expect(placed[0]).toMatchObject({ level: 0 });
    expect((placed[0]?.x ?? 0) + (placed[0]?.width ?? 0)).toBeCloseTo(1);
    expect(reach[0]).toBe(1);
    expect(reach[1]).toBeCloseTo(placed[0]?.x ?? 0);
    expect(reach[2]).toBeCloseTo(placed[0]?.x ?? 0);
    expect(reach.slice(3)).toEqual([1, 1]);
    expect(placed[1]).toMatchObject({ level: 0, x: 0 });
  });

  it('keeps short pieces clear of the tall ones on the same shelf', () => {
    const { placed } = place([vase, ...times(6, mug)]);
    const tall = placed[0]?.x ?? 0;
    for (const { x, width } of placed.slice(1)) expect(x + width).toBeLessThanOrEqual(tall + 1e-9);
  });

  it('puts a tall piece on the lowest pair of shelves with room', () => {
    expect(levels([...times(4, plate), vase])).toEqual([0, 0, 0, 0, 1]);
  });

  it('never leaves the kiln, whatever is in it', () => {
    const load = [...times(9, floorVase), ...times(12, vase), ...times(30, mug), ...times(8, plate)];
    for (const { level, row, x, width, piece: item } of place(load).placed) {
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level + item.levels).toBeLessThanOrEqual(SHELVES);
      expect(row).toBeGreaterThanOrEqual(0);
      expect(row).toBeLessThan(DEPTH);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('handles a piece bigger than the shelf and a kiln lower than the piece', () => {
    expect(arrange([piece('Table top', { area: 900 })], SHELF, 5).placed[0]).toMatchObject({ x: 0, level: 0 });
    expect(arrange([floorVase], SHELF, 2).placed[0]).toMatchObject({ level: 0 });
  });

  it('does not move earlier pieces to another shelf when one is added', () => {
    const load = [...times(3, plate), vase, ...times(9, mug)];
    expect(levels([...load, mug]).slice(0, load.length)).toEqual(levels(load));
  });
});

describe('lastKiln', () => {
  const kiln = SHELF * SHELVES;

  it('is the whole load while it fits one kiln', () => {
    expect(lastKiln(times(20, plate), kiln)).toHaveLength(20);
    expect(lastKiln([], kiln)).toEqual([]);
  });

  it('starts the next kiln with the piece that no longer fits', () => {
    expect(lastKiln(times(21, plate), kiln)).toHaveLength(1);
    expect(lastKiln([...times(19, plate), mug, floorVase], kiln)).toEqual([floorVase]);
  });
});
