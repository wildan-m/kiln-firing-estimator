import { html } from '../html.ts';
import { renderPage } from './layout.ts';

export const renderPhone = (): string => renderPage({
  title: 'Phone view',
  style: 'office',
  body: html`<header>
  <h1>Phone view</h1>
  <p>The home page in a window 390 px wide, the width of a common phone.</p>
  <nav aria-label="Pages"><a href="/">Open the full page</a></nav>
</header>
<main class="phone">
  <iframe src="/" title="Home page at phone width" width="390"></iframe>
  <section id="message" aria-live="polite">
    <h2>Text message</h2>
    <p>On a phone the photo button opens the messages app with the text filled in. Use it in the phone view and the message shows here.</p>
  </section>
</main>
<script type="module" src="/preview/client/phone.ts"></script>`,
});
