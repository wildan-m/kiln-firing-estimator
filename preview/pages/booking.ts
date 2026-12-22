import type { Content } from '../content.ts';
import { html } from '../html.ts';
import { renderPage } from './layout.ts';

/** Shows what the external booking page would receive. Booking itself happens in the studio's booking tool. */
export function renderBooking(content: Content, received: URLSearchParams): string {
  const address = content['estimator-settings'][0]?.['Booking URL'] ?? '';
  const services = [...new Set(content['kiln-tiers'].map((tier) => tier['Booking service'] ?? '').filter(Boolean))];
  const chosen = received.get('service') ?? '';
  const values = [...received];

  return renderPage({
    title: 'Booking stand-in',
    style: 'office',
    body: html`<header>
  <h1>Booking stand-in</h1>
  <p>The live site opens the studio's own booking tool here. This page only shows what that tool receives.</p>
  <nav aria-label="Pages"><a href="/">Back to the estimate</a></nav>
</header>
<main class="booking">
  <section>
    <h2>Service to choose</h2>
    <ul class="services">${services.map((service) => html`<li ${service === chosen && html`class="chosen" aria-current="true"`}>${service}${service === chosen && html`<b>From the estimate</b>`}</li>`)}</ul>
    ${chosen && !services.includes(chosen) && html`<p>The estimate sent "${chosen}", which is not in Kiln Tiers.</p>`}
  </section>
  <section>
    <h2>Values received</h2>
    ${values.length
      ? html`<table><thead><tr><th scope="col">Name</th><th scope="col">Value</th></tr></thead><tbody>${values.map(([name, value]) => html`<tr><th scope="row">${name}</th><td>${value}</td></tr>`)}</tbody></table>`
      : html`<p>None yet. Build an estimate and use the booking button.</p>`}
    <h2>Address the button opens</h2>
    <p class="address">${address.split('?')[0]}${values.map(([name, value], index) => html`<wbr>${index ? '&' : '?'}${new URLSearchParams({ [name]: value }).toString()}`)}</p>
  </section>
</main>`,
  });
}
