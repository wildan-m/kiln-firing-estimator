/** A small QR code encoder: byte mode, error correction level M, versions 1 to 20 (up to 666 bytes). */

const CHECK_BYTES = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
const BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];

const MASKS: ((x: number, y: number) => number)[] = [
  (x, y) => (x + y) % 2,
  (_, y) => y % 2,
  (x) => x % 3,
  (x, y) => (x + y) % 3,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3),
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2,
];

const bit = (value: number, index: number): number => (value >>> index) & 1;

/** Multiplication in the field GF(256) used by QR codes. */
function multiply(a: number, b: number): number {
  let product = 0;
  for (let index = 7; index >= 0; index -= 1) product = (product << 1) ^ (bit(product, 7) * 0x11d) ^ (bit(b, index) * a);
  return product;
}

function checkBytes(data: readonly number[], count: number): number[] {
  const divisor = new Array<number>(count).fill(0).with(-1, 1);
  let root = 1;
  for (let round = 0; round < count; round += 1) {
    divisor.forEach((value, index) => {
      divisor[index] = multiply(value, root) ^ (divisor[index + 1] ?? 0);
    });
    root = multiply(root, 2);
  }
  let remainder = new Array<number>(count).fill(0);
  for (const value of data) {
    const factor = value ^ (remainder[0] ?? 0);
    remainder = divisor.map((term, index) => (remainder[index + 1] ?? 0) ^ multiply(term, factor));
  }
  return remainder;
}

/** Remainder used by the format and version fields. */
const withRemainder = (value: number, bits: number, generator: number): number => {
  let remainder = value;
  for (let round = 0; round < bits; round += 1) remainder = (remainder << 1) ^ (bit(remainder, bits - 1) * generator);
  return (value << bits) | remainder;
};

const alignmentSteps = (version: number): number[] => {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  return [6, ...Array.from({ length: count - 1 }, (_, index) => version * 4 + 10 - index * step)];
};

/** Lower is easier to scan: long runs, solid blocks, finder look-alikes and an uneven mix all add up. */
function penalty(grid: readonly (readonly number[])[]): number {
  const size = grid.length;
  const rows = grid.map((row) => row.join(''));
  const columns = grid.map((_, x) => grid.map((row) => row[x]).join(''));
  let score = 0;
  for (const line of [...rows, ...columns]) {
    for (const run of line.match(/0{5,}|1{5,}/g) ?? []) score += run.length - 2;
    score += 40 * (line.match(/(?=00001011101|10111010000)/g) ?? []).length;
  }
  for (let y = 1; y < size; y += 1) {
    for (let x = 1; x < size; x += 1) {
      const sum = (grid[y]?.[x] ?? 0) + (grid[y]?.[x - 1] ?? 0) + (grid[y - 1]?.[x] ?? 0) + (grid[y - 1]?.[x - 1] ?? 0);
      if (sum % 4 === 0) score += 3;
    }
  }
  const dark = rows.join('').replaceAll('0', '').length;
  return score + 10 * Math.floor(Math.abs((dark / size ** 2) * 100 - 50) / 5);
}

/** How many bytes one version holds, and how they are split into blocks with check bytes. */
function layoutOf(version: number): { total: number; checks: number; blocks: number; capacity: number } {
  const aligned = Math.floor(version / 7) + 2;
  const modules = (16 * version + 128) * version + 64
    - (version > 1 ? (25 * aligned - 10) * aligned - 55 : 0) - (version > 6 ? 36 : 0);
  const total = Math.floor(modules / 8);
  const checks = CHECK_BYTES[version - 1] ?? 0;
  const blocks = BLOCKS[version - 1] ?? 0;
  return { total, checks, blocks, capacity: total - checks * blocks };
}

/** Returns the grid of modules, 1 for dark, or null when the text is too long. */
export function encodeQr(text: string): number[][] | null {
  const bytes = [...new TextEncoder().encode(text)];

  let version = 1;
  let layout = layoutOf(version);
  while (bytes.length + (version > 9 ? 3 : 2) > layout.capacity) {
    version += 1;
    if (version > BLOCKS.length) return null;
    layout = layoutOf(version);
  }
  const { total, checks, blocks, capacity } = layout;

  // Mode, length and text, then padding up to the capacity.
  const lengthBits = version > 9 ? 16 : 8;
  let bits = `0100${bytes.length.toString(2).padStart(lengthBits, '0')}${bytes.map((byte) => byte.toString(2).padStart(8, '0')).join('')}`;
  bits = bits.padEnd(Math.min(bits.length + 4, capacity * 8), '0');
  bits = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
  const data = (bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2));
  for (let pad = 0xec; data.length < capacity; pad ^= 0xfd) data.push(pad);

  // Split into blocks, add check bytes, then interleave.
  const shortBlocks = blocks - (total % blocks);
  const shortLength = Math.floor(total / blocks) - checks;
  let offset = 0;
  const parts = Array.from({ length: blocks }, (_, index) => {
    const part = data.slice(offset, (offset += shortLength + (index < shortBlocks ? 0 : 1)));
    return { part, check: checkBytes(part, checks) };
  });
  const stream: number[] = [];
  for (let index = 0; index <= shortLength; index += 1) {
    for (const { part } of parts) if (index < part.length) stream.push(part[index] ?? 0);
  }
  for (let index = 0; index < checks; index += 1) for (const { check } of parts) stream.push(check[index] ?? 0);

  const size = version * 4 + 17;
  const grid = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const fixed = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean | number): void => {
    const row = grid[y];
    const lock = fixed[y];
    if (!row || !lock || x < 0 || x >= size) return;
    row[x] = dark ? 1 : 0;
    lock[x] = true;
  };
  const square = (centreX: number, centreY: number, reach: number, light: readonly number[]): void => {
    for (let y = -reach; y <= reach; y += 1) {
      for (let x = -reach; x <= reach; x += 1) set(centreX + x, centreY + y, !light.includes(Math.max(Math.abs(x), Math.abs(y))));
    }
  };

  for (let index = 0; index < size; index += 1) {
    set(6, index, index % 2 === 0);
    set(index, 6, index % 2 === 0);
  }
  const steps = alignmentSteps(version);
  for (const x of steps) {
    for (const y of steps) {
      const corner = (x === 6 && y === 6) || (x === 6 && y === size - 7) || (x === size - 7 && y === 6);
      if (!corner) square(x, y, 2, [1]);
    }
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) square(x, y, 4, [2, 4]);

  const drawFormat = (mask: number): void => {
    const format = withRemainder(mask, 10, 0x537) ^ 0x5412;
    for (let index = 0; index < 15; index += 1) {
      const dark = bit(format, index);
      if (index < 6) set(8, index, dark);
      else if (index < 8) set(8, index + 1, dark);
      else set(index === 8 ? 7 : 14 - index, 8, dark);
      if (index < 8) set(size - 1 - index, 8, dark);
      else set(8, size - 15 + index, dark);
    }
    set(8, size - 8, 1);
  };
  drawFormat(0);
  if (version > 6) {
    const field = withRemainder(version, 12, 0x1f25);
    for (let index = 0; index < 18; index += 1) {
      set(size - 11 + (index % 3), Math.floor(index / 3), bit(field, index));
      set(Math.floor(index / 3), size - 11 + (index % 3), bit(field, index));
    }
  }

  // The stream runs in two-module columns from the right edge, up and down, around the fixed parts.
  let position = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const y = (right + 1) & 2 ? step : size - 1 - step;
      for (const x of [right, right - 1]) {
        const row = grid[y];
        if (!row || fixed[y]?.[x]) continue;
        row[x] = bit(stream[position >> 3] ?? 0, 7 - (position & 7));
        position += 1;
      }
    }
  }

  let best = grid;
  let lowest = Infinity;
  MASKS.forEach((light, mask) => {
    drawFormat(mask);
    const masked = grid.map((row, y) => row.map((value, x) => (fixed[y]?.[x] || light(x, y) ? value : value ^ 1)));
    const score = penalty(masked);
    if (score < lowest) {
      lowest = score;
      best = masked;
    }
  });
  return best;
}

/** One SVG path for all dark modules, one unit per module. */
export const qrPath = (grid: readonly (readonly number[])[]): string =>
  grid.map((row, y) => [...row.join('').matchAll(/1+/g)].map(({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`).join('')).join('');
