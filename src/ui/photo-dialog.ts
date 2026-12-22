import type { Settings } from '../collections/catalog.ts';
import { encodeQr, qrPath } from '../links/qr.ts';
import { drawn, h } from './dom.ts';

/** Shows the text message link as a QR code, drawn in the page. The phone that scans it opens the finished message. */
export function openPhotoDialog({ photoButton, studio, textNumber }: Settings, link: string, message: string): void {
  const code = encodeQr(link);
  const close = (): void => { dialog.close(); };
  const dialog = h(
    'dialog',
    { class: 'ke-dialog', 'aria-labelledby': 'ke-dialog-title', close: () => { dialog.remove(); } },
    code && drawn(`<svg class="ke-qr" role="img" aria-label="QR code that opens the text message" viewBox="-4 -4 ${code.length + 8} ${code.length + 8}"><path d="${qrPath(code)}"/></svg>`),
    h(
      'div',
      {},
      h('h2', { id: 'ke-dialog-title' }, photoButton),
      h(
        'ol',
        {},
        code && h('li', {}, 'Point your phone camera at the code.'),
        !code && h('li', {}, `Start a text message to ${textNumber}.`),
        h('li', {}, 'Add a photo of the piece, with a ruler or a mug for scale.'),
        h('li', {}, 'Send it. The message is already written:'),
      ),
      h('blockquote', {}, message),
      h('p', {}, `${studio}, ${textNumber}`),
    ),
    h('button', { type: 'button', class: 'ke-close', 'aria-label': 'Close', click: close }),
  );
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  document.body.append(dialog);
  dialog.showModal();
}
