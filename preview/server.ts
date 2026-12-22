import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { join, resolve } from 'node:path';
import { build, createServer as createViteServer } from 'vite';
import { writeEmbed } from '../scripts/make-embed.ts';
import { COLLECTION_KEYS, type CollectionKey } from '../src/collections/schema.ts';
import { ContentStore } from './content.ts';
import { renderBooking } from './pages/booking.ts';
import { emptyRow, readForm, renderContentEditor } from './pages/content-editor.ts';
import { renderHome } from './pages/home.ts';
import { renderPhone } from './pages/phone.ts';

const LARGEST_FORM = 1_000_000;

const root = join(import.meta.dirname, '..');
const port = Number(process.env.PORT ?? 4310);
const store = new ContentStore(join(root, 'cms'), resolve(root, process.env.CONTENT_DIR ?? '.working-copy'));

const isCollection = (key: string): key is CollectionKey => (COLLECTION_KEYS as readonly string[]).includes(key);

function send(response: ServerResponse, status: number, body: string): void {
  response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(body);
}

function redirect(response: ServerResponse, location: string): void {
  response.writeHead(303, { location }).end();
}

async function readBody(request: IncomingMessage): Promise<URLSearchParams> {
  let body = '';
  for await (const chunk of request.setEncoding('utf8')) {
    body += String(chunk);
    if (body.length > LARGEST_FORM) throw new Error('The form is too long.');
  }
  return new URLSearchParams(body);
}

/** Saves a collection. The browser is sent back to the editor, so a reload never saves twice. */
async function saveContent(key: string, request: IncomingMessage, response: ServerResponse): Promise<void> {
  // Another website open in the same browser must not be able to write to this folder.
  if (request.headers.origin !== `http://${request.headers.host ?? ''}`) {
    send(response, 403, 'Forms are only accepted from this page.');
    return;
  }
  if (!isCollection(key)) {
    send(response, 404, 'Not found');
    return;
  }
  const form = await readBody(request);
  if (form.get('action') === 'reset') {
    store.reset();
    redirect(response, `/cms/${key}?done=reset`);
    return;
  }
  const rows = readForm(key, form);
  const adding = form.get('action') === 'add';
  store.save(key, adding ? [...rows, emptyRow(key)] : rows);
  redirect(response, `/cms/${key}?done=${adding ? 'added' : form.has('remove') ? 'removed' : 'saved'}`);
}

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', `http://localhost:${port}`);
  const [, page = '', key = ''] = url.pathname.split('/');

  if (page === 'cms' && request.method === 'POST') await saveContent(key, request, response);
  else if (page === '') send(response, 200, renderHome(store.all(), embed, url.origin));
  else if (page === 'cms' && isCollection(key)) send(response, 200, renderContentEditor(key, store, url.searchParams.get('done') ?? ''));
  else if (page === 'cms') redirect(response, '/cms/pieces');
  else if (page === 'phone') send(response, 200, renderPhone());
  else if (page === 'booking') send(response, 200, renderBooking(store.all(), url.searchParams));
  else vite.middlewares(request, response, () => { send(response, 404, 'Not found'); });
}

const server = createHttpServer((request, response) => {
  handle(request, response).catch((error: unknown) => {
    console.error(error);
    if (!response.headersSent) send(response, 500, 'Something went wrong. The details are in the terminal.');
  });
});
const vite = await createViteServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'warn',
  publicDir: false,
  optimizeDeps: { noDiscovery: true },
  server: { middlewareMode: true, ws: { server } },
});

/** What goes into the Code Embed on the live site. Kept in memory, so clearing dist never breaks the page. */
let embed = '';

/** Builds the widget with the production settings and again after every change, then reloads open pages. */
async function watchWidget(): Promise<void> {
  const watcher = await build({ root, logLevel: 'warn', build: { watch: {} } });
  if (!('on' in watcher)) return;
  await new Promise<void>((ready) => {
    watcher.on('event', (event) => {
      if (event.code === 'ERROR') console.error(event.error.message);
      if (event.code !== 'END') return;
      embed = writeEmbed();
      // Vite keeps an unsent reload for the next visitor, who would lose what they just entered.
      if (vite.ws.clients.size) vite.ws.send({ type: 'full-reload' });
      ready();
    });
  });
}

await watchWidget();
server.listen(port, '127.0.0.1', () => {
  console.log(`Home page        http://localhost:${port}
Content editor   http://localhost:${port}/cms
Phone view       http://localhost:${port}/phone
Booking          http://localhost:${port}/booking`);
});
