import type { ICONS } from '../collections/schema.ts';

/**
 * Pottery drawn for this project: front view from slightly above, so every opening shows.
 * Each drawing is [width, height, clay parts, shaded openings, lines]. About ten units are one inch.
 * Clay parts are split by "|" and painted in order, so a body covers the root of its handle.
 * A glaze firing dips every part to two thirds. "^" marks a part the glaze covers whole, "_" one that stays bare.
 */
type Drawing = readonly [width: number, height: number, clay: string, openings: string, lines: string];

const oval = (x: number, y: number, across: number, down: number): string =>
  `M${x - across} ${y}a${across} ${down} 0 1 0 ${across * 2} 0a${across} ${down} 0 1 0-${across * 2} 0z`;

const DRAWINGS: Record<(typeof ICONS)[number], Drawing> = {
  Mug: [52, 46, 'M36 14c16-3 16 23-1 21l.5-5c8 0 8-12 .5-11z|M4 8C4 20 5 31 7 38q2 6 8 6h11q6 0 8-6c2-7 3-18 3-30z', oval(20.5, 8, 16.5, 4.5), ''],
  Tumbler: [32, 48, 'M2 6l4 35q.6 5 5 5h10q4.4 0 5-5l4-35z', oval(16, 6, 14, 4), 'M4 22q12 5 24 0'],
  Bowl: [64, 38, 'M3 9c1 15 11 22 20 24v3h18v-3c9-2 19-9 20-24z', oval(32, 9, 29, 6.5), ''],
  Plate: [108, 30, `_M3 11c6 9 24 13 34 14v3h34v-3c10-1 28-5 34-14z|^${oval(54, 11, 51, 9)}`, '', oval(54, 12, 31, 4.5)],
  Platter: [150, 34, `^M18 8C6 4 0 11 3 16s10 4 17 1zM132 8c12-4 18 3 15 8s-10 4-17 1z|_M14 13c8 9 28 13 42 14v4h38v-4c14-1 34-5 42-14z|^${oval(75, 12, 61, 10)}`, '', oval(75, 13, 41, 5.5)],
  Teapot: [98, 62, 'M30 48C12 44 15 27 3 22l4-5c15 2 17 13 26 13zM64 28c30-11 33 24 2 26v-6c20-1 17-21-2-14z|M31 24c-14 8-15 28 2 36h31c17-8 16-28 2-36z|^M29 25c3-14 36-14 39 0q-19 5-39 0z|^M44.5 11a4 4 0 1 1 8 0a4 4 0 1 1-8 0z', '', ''],
  Pitcher: [64, 100, 'M44 20c23-4 23 36 6 41v-6c10-5 9-30-6-28z|M12 8C14 24 3 34 3 58c0 20 7 32 14 39h24c7-7 13-19 13-39 0-24-12-34-10-52-6 6-26 7-32 2z', 'M12 8c6 6 26 5 32-2-8-4-24-4-32 2z', 'M4 50q25 9 49 0'],
  Jar: [60, 78, 'M9 28C1 38 1 64 13 76h34c12-12 12-38 4-48z|^M5 28c2-15 48-15 50 0q-25 6-50 0z|^M25 12a5 5 0 1 1 10 0a5 5 0 1 1-10 0z', '', 'M4 48q26 8 52 0'],
  Planter: [88, 86, 'M12 24l8 54q1 6 7 6h34q6 0 7-6l8-54z|^M4 9h80v15q-40 8-80 0z', oval(44, 9, 40, 6), ''],
  Vase: [56, 118, 'M20 6c3 18-16 30-16 58 0 24 10 42 15 52h18c5-10 15-28 15-52 0-28-19-40-16-58z', oval(28, 6, 8, 2.8), 'M6 50q22 8 44 0'],
  'Floor vase': [92, 190, 'M28 8c3 14-1 24-8 34C2 66 2 100 16 134c6 16 10 34 10 53h40c0-19 4-37 10-53 14-34 14-68-4-92-7-10-11-20-8-34z', oval(46, 8, 18, 4.5), 'M8 70q38 12 76 0M8 98q38 12 76 0'],
  Tile: [48, 50, '^M3 9l6-6h36l-6 6z|M39 9l6-6v38l-6 6z|M3 9h36v38H3z', '', 'M21 15c9 7 9 19 0 26-9-7-9-19 0-26zM21 15v26'],
  Figurine: [62, 54, '_M25 40l-3 12h18l-3-12z|^M9 15l-7 4 8 3z|M14 11c8-9 18-3 19 5 1 6 7 8 13 7l14-7c0 15-13 27-29 27C16 43 6 36 8 23c0-5 2-9 6-12z', oval(17, 18, 1.2, 1.2), 'M26 26c4 9 15 9 22 2'],
  Pot: [64, 60, 'M14 9c2 6-11 12-11 26 0 12 8 20 14 23h30c6-3 14-11 14-23C61 21 48 15 50 9z', oval(32, 9, 18, 4.5), ''],
};

const isDrawing = (icon: string): icon is keyof typeof DRAWINGS => Object.hasOwn(DRAWINGS, icon);
const idOf = (icon: string): string => `ke-${icon.toLowerCase().replace(' ', '-')}`;

const partOf = (part: string): string => {
  const kind = part.startsWith('^') ? ' ke-top' : part.startsWith('_') ? ' ke-foot' : '';
  return `<path class="ke-clay${kind}" d="${part.replace(/^[_^]/, '')}"/>`;
};

/** Hidden sheet with every drawing. Colours come from custom properties, so one drawing works everywhere. */
export const DRAWING_SHEET = Object.entries(DRAWINGS)
  .map(([icon, [width, height, clay, openings, lines]]) =>
    `<symbol id="${idOf(icon)}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMax meet">`
    + clay.split('|').map(partOf).join('')
    + `<path class="ke-open" d="${openings}"/><path class="ke-line" d="${lines}"/></symbol>`)
  .join('');

/** An icon name staff mistyped falls back to a plain pot. */
export const drawingOf = (icon: string): { id: string; ratio: number } => {
  const known = isDrawing(icon) ? icon : 'Pot';
  const [width, height] = DRAWINGS[known];
  return { id: idOf(known), ratio: width / height };
};
