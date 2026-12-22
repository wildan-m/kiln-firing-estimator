import type { Piece } from '../collections/catalog.ts';
import { h, drawn } from './dom.ts';
import { drawingOf } from './drawings.ts';

export interface Tiles {
  element: HTMLElement;
  update(load: readonly Piece[]): void;
}

/** One tile per piece. Tapping a tile adds a piece and dips the tile in glaze, where the count and the buttons live. */
export function createTiles(pieces: readonly Piece[], add: (piece: Piece) => void, remove: (piece: Piece) => void): Tiles {
  const widest = Math.max(...pieces.map(({ area }) => area));
  const counters = new Map<Piece, (count: number) => void>();

  const tiles = pieces.map((piece) => {
    const { id, ratio } = drawingOf(piece.icon);
    const name = piece.name.toLowerCase();
    const count = h('span', { class: 'ke-count' });
    const less = h('button', {
      type: 'button',
      class: 'ke-less',
      'aria-label': `Remove one ${name}`,
      click: () => {
        remove(piece);
        // With the last piece gone this button disappears, so keyboard focus goes back to the tile.
        if (!tile.classList.contains('ke-on')) main.focus();
      },
    });
    const more = h('button', { type: 'button', class: 'ke-more', 'aria-label': `Add one more ${name}`, click: () => { add(piece); } });
    // Bigger pieces get a bigger drawing, softened so that a mug next to a platter is still easy to see.
    const width = Math.round(34 + 46 * Math.sqrt(piece.area / widest));
    const main = h(
      'button',
      { type: 'button', class: 'ke-tile-add', click: () => { add(piece); } },
      drawn(`<svg aria-hidden="true" viewBox="0 0 ${width} ${width / ratio}" style="max-width:${width}px"><use href="#${id}" width="${width}" height="${width / ratio}"/></svg>`),
      h('span', { class: 'ke-tile-name' }, piece.name),
    );
    const tile = h('li', { class: 'ke-tile' }, main, h('div', { class: 'ke-dip' }, less, count, more));

    counters.set(piece, (amount) => {
      tile.classList.toggle('ke-on', amount > 0);
      count.textContent = String(amount || '');
      main.setAttribute('aria-label', amount ? `${piece.name}, ${amount} in the kiln. Add one more` : `${piece.name}. Add one`);
    });
    return tile;
  });

  return {
    element: h('ul', { class: 'ke-tiles', 'aria-label': 'Pieces' }, ...tiles),
    update(load) {
      for (const [piece, show] of counters) show(load.filter((item) => item === piece).length);
    },
  };
}
