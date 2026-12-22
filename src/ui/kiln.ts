import type { Catalog, Piece } from '../collections/catalog.ts';
import type { Estimate } from '../pricing/estimate.ts';
import { arrange, DEPTH, lastKiln } from './arrange.ts';
import { drawn, h } from './dom.ts';
import { drawingOf } from './drawings.ts';

export interface Kiln {
  element: HTMLElement;
  /** Draws the load and returns how full the last kiln is, 0 to 1. */
  update(load: readonly Piece[], estimate: Estimate | null): number;
}

// Inside of the kiln in drawing units: the shelves share 400 units of height above the floor at y = 500.
const WALL = 33;
const WIDTH = 300;
const FLOOR = 500;
const HEIGHT = 400;
const DEEP = 13;
const MOST_DRAWN = 260;

/** Shelves are drawn as whole levels, so 4.5 shelves per kiln shows five. */
const levelCount = (shelvesPerKiln: number): number => Math.max(1, Math.min(10, Math.ceil(shelvesPerKiln)));

const kilnMarkup = (levels: number): string => `<svg class="ke-kiln" viewBox="0 0 366 566" aria-hidden="true">
<defs>
<pattern id="ke-brick" width="36" height="20" patternUnits="userSpaceOnUse"><path class="ke-brick" d="M0 0h36v20H0z"/><path class="ke-mortar" d="M0 10h36M0 20h36M9 0v10M27 10v10"/></pattern>
<radialGradient id="ke-glow" cy="1" r="1.05"><stop class="ke-hot" stop-opacity=".95"/><stop class="ke-warm" offset=".32" stop-opacity=".62"/><stop class="ke-warm" offset="1" stop-opacity=".05"/></radialGradient>
<linearGradient id="ke-dip" x2="0" y2="1"><stop class="ke-coat" offset=".66"/><stop class="ke-bare" offset=".66"/></linearGradient>
</defs>
<path class="ke-wall" d="M268 80V8h42v72z"/><path class="ke-steel" d="M262 3h54v11h-54z"/>
<path class="ke-wall" d="M8 524V96C8 10 358 10 358 96v428z"/><path class="ke-arch ke-joints" d="M20 104C20 27 346 27 346 104"/><path class="ke-arch" d="M20 104C20 27 346 27 346 104"/>
<path class="ke-inside" d="M33 524V104c0-48 300-48 300 0v420z"/><path class="ke-fire" fill="url(#ke-glow)" d="M33 524V104c0-48 300-48 300 0v420z"/>
<g class="ke-flames">${[62, 122, 183, 244, 304].map((x) => `<path d="M${x} 524c-9-5-7-11-1-19 2 5 9 9 7 15z"/>`).join('')}</g>
${Array.from({ length: levels }, () => `<g class="ke-level"><path class="ke-posts"/><path class="ke-shelf-top"/><path class="ke-shelf"/>${'<g></g>'.repeat(DEPTH)}</g>`).join('')}
<path class="ke-outline" d="M33 524V104c0-48 300-48 300 0v420"/>
<path class="ke-steel" d="M4 100h9v424H4zM353 100h9v424h-9z"/>
<circle class="ke-steel" cx="66" cy="554" r="10"/><circle class="ke-steel" cx="300" cy="554" r="10"/><path class="ke-steel" d="M10 524h346v28H10z"/>
</svg>`;

export function createKiln({ tiers, settings }: Catalog, empty: () => void): Kiln {
  const levels = levelCount(settings.shelvesPerKiln);
  const step = HEIGHT / levels;
  const drawing = drawn(kilnMarkup(levels));
  const shelves = [...drawing.querySelectorAll('.ke-level')].map((group) => ({
    parts: [...group.querySelectorAll('path')],
    rows: [...group.querySelectorAll('g')],
  }));

  // Labels sit at the true height of their tier. Where two would touch, the upper one moves up.
  let place = '0px - 1.25em';
  const labels = tiers.map((tier) => {
    const height = `${Math.min(100, (tier.shelves / settings.shelvesPerKiln) * 100)}%`;
    place = `max(${height}, ${place} + 1.25em)`;
    return { tier, element: h('li', { style: `bottom:${place}` }, tier.name), tick: h('i', { style: `bottom:${height}` }) };
  });
  const meter = h(
    'div',
    { class: 'ke-gauge', role: 'meter', 'aria-label': 'Kiln meter', 'aria-valuemin': 0, 'aria-valuemax': 100 },
    h('div', { class: 'ke-track' }, h('b'), ...labels.map(({ tick }) => tick)),
    h('ol', {}, ...labels.map(({ element }) => element)),
  );
  const caption = h('figcaption');
  const clear = h('button', { type: 'button', class: 'ke-link ke-empty', click: empty }, 'Empty the kiln');
  const element = h('figure', { class: 'ke-figure' }, clear, h('div', { class: 'ke-stage' }, drawing, meter, caption));

  let shown: { piece: Piece; node: SVGUseElement }[] = [];

  function draw(load: readonly Piece[]): void {
    const { placed, reach } = arrange(load.slice(0, MOST_DRAWN), settings.shelfArea, levels);
    shelves.forEach(({ parts: [posts, top, front] }, level) => {
      const y = FLOOR - level * step;
      const end = WALL + WIDTH * (reach[level] ?? 1);
      // The right post stands on this shelf and holds the next one, so it goes where both of them reach.
      const post = Math.min(end, WALL + WIDTH * (reach[level + 1] ?? 1)) - 22;
      top?.setAttribute('d', `M${WALL} ${y}H${end}l-9-${DEEP}H${WALL + 9}z`);
      front?.setAttribute('d', `M${WALL} ${y}H${end}v6H${WALL}z`);
      posts?.setAttribute('d', level + 1 < levels
        ? [WALL + 14, post].map((x) => `M${x} ${y - DEEP + 3}v-${step - DEEP - 3}h8v${step - DEEP - 3}z`).join('')
        : '');
    });

    placed.forEach(({ piece, level, row, x, width }, index) => {
      let item = shown[index];
      if (item?.piece !== piece) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', 'use');
        node.setAttribute('href', `#${drawingOf(piece.icon).id}`);
        item?.node.remove();
        item = { piece, node };
        shown[index] = item;
      }
      const { node } = item;
      const height = Math.min(piece.levels, levels) * step - 9 - DEEP;
      node.setAttribute('width', String(width * WIDTH));
      node.setAttribute('height', String(height));
      node.style.transform = `translate(${WALL + x * WIDTH}px,${FLOOR - level * step - height - (DEPTH - 1 - row) * 3 + 1}px)`;
      const shelf = shelves[level]?.rows[row];
      if (node.parentNode !== shelf) shelf?.append(node);
    });
    for (const { node } of shown.slice(placed.length)) node.remove();
    shown = shown.slice(0, placed.length);
  }

  return {
    element,
    update(load, estimate) {
      const { shelvesPerKiln, shelfArea } = settings;
      const loads = estimate?.loads ?? 0;
      const filled = estimate ? estimate.shelves - (loads - 1) * shelvesPerKiln : 0;
      const share = Math.min(1, filled / shelvesPerKiln);
      draw(lastKiln(load, shelfArea * shelvesPerKiln));

      element.classList.toggle('ke-lit', load.length > 0);
      clear.hidden = !load.length;
      for (const { tier, element: label } of labels) label.classList.toggle('ke-now', tier === estimate?.tier);
      const amount = Math.round(filled * 10) / 10 || (filled ? 0.1 : 0);
      caption.textContent = `${loads > 1 ? `Kiln ${loads} of ${loads}: ` : ''}${amount} of ${shelvesPerKiln} shelves`;
      meter.setAttribute('aria-valuenow', String(Math.round(share * 100)));
      meter.setAttribute('aria-valuetext', estimate ? `${estimate.title}, ${caption.textContent}` : 'Empty');
      return share;
    },
  };
}
