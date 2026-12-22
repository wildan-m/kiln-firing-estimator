import { parseAmount } from '../../src/collections/amount.ts';
import { formatMoney } from '../../src/pricing/money.ts';
import { COLLECTION_KEYS } from '../../src/collections/schema.ts';
import { isOn, renderCollectionList } from '../collection-lists.ts';
import type { Content } from '../content.ts';
import type { Row } from '../csv.ts';
import { html, Html } from '../html.ts';
import { renderPage } from './layout.ts';

const number = (value: string | undefined): number => parseAmount(value ?? '') ?? 0;
const currencyOf = (settings: Row): string => settings['Currency code']?.trim().toUpperCase().match(/^[A-Z]{3}$/)?.[0] ?? 'USD';

/** Search engines read this block. Everything in it comes from Estimator Settings and Kiln Tiers. */
export function structuredData(settings: Row, tiers: readonly Row[], url: string): Html {
  const currency = currencyOf(settings);
  const prices = tiers.map((tier) => number(tier.Price)).filter(Boolean);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: settings['Studio name'],
    url,
    telephone: settings['Text number'],
    address: { '@type': 'PostalAddress', addressLocality: settings.Town, addressRegion: settings.Region },
    ...(prices.length && { priceRange: `${formatMoney(Math.min(...prices), currency)} to ${formatMoney(Math.max(...prices), currency)}` }),
    makesOffer: tiers.map((tier) => ({
      '@type': 'Offer', name: `${tier.Name ?? ''} firing`, description: tier.Description, price: number(tier.Price), priceCurrency: currency,
    })),
  };
  return new Html(`<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`);
}

/** A small kiln from the side with the shelves of one tier filled in. */
const shelfDiagram = (shelves: number, perKiln: number): Html => {
  const levels = Math.max(1, Math.min(10, Math.ceil(perKiln)));
  const step = 40 / levels;
  return html`<svg class="shelf-diagram" viewBox="0 0 50 54" aria-hidden="true"><path class="shell" d="M3 52V13C3 0 47 0 47 13v39z"/>${
    Array.from({ length: levels }, (_, level) => {
      const share = Math.max(0, Math.min(1, shelves - level));
      const y = 50 - (level + 1) * step;
      return html`<path class="shelf" d="M8 ${y + step}h34"/>${share > 0 && html`<path class="ware" d="M8 ${y + 1.5}h${34 * share}v${step - 2.5}h${-34 * share}z"/>`}`;
    })
  }</svg>`;
};

const DIP = 'M0 40V17c60-9 116-9 172-3s96 11 158 6 104-15 170-11 92 16 160 14 118-19 184-16 100 14 160 14 122-16 186-13 112 15 170 12 104-10 152-6v26z';
const dipLine = (kind: string): Html => html`<svg class="dip-line ${kind}" viewBox="0 0 1512 40" preserveAspectRatio="none" aria-hidden="true"><path d="${DIP}"/></svg>`;

const mark = html`<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 41V10M24 17c-3-1-5-3-5.5-6M24 17c3-1 5-3 5.5-6M24 24c-5-1-8-4-9-8M24 24c5-1 8-4 9-8M24 31c-6-1-10-4-12-9M24 31c6-1 10-4 12-9M24 38c-7-1-11-4-14-9M24 38c7-1 11-4 14-9"/></svg>`;

const firingCurve = html`<svg class="curve" viewBox="0 0 1200 330" role="img" aria-label="Temperature of a cone 6 firing over a day and a half: a slow start, a climb to 2232 F after 12 hours, then a long cool down">
<defs><linearGradient id="heat" x2="0" y2="1"><stop stop-color="#e8743b" stop-opacity=".62"/><stop offset="1" stop-color="#d5a98c" stop-opacity=".12"/></linearGradient></defs>
<path class="area" d="M20 300C70 296 96 276 130 272C190 266 240 72 372 46C392 42 404 42 414 52C470 110 520 206 640 244C780 282 960 292 1180 297V318H20z"/>
<path class="level" d="M20 46H1180M20 84H1180"/>
<path class="line" d="M20 300C70 296 96 276 130 272C190 266 240 72 372 46C392 42 404 42 414 52C470 110 520 206 640 244C780 282 960 292 1180 297"/>
<path class="axis" d="M20 318H1180M20 312v12M392 312v12M1180 312v12"/>
<g class="labels"><text x="1180" y="36" text-anchor="end">Cone 6, 2232 F</text><text x="1180" y="104" text-anchor="end">Bisque, cone 04, 1945 F</text></g>
<g class="stops"><circle cx="20" cy="300" r="15"/><circle cx="392" cy="43" r="15"/><circle cx="1180" cy="297" r="15"/><text x="20" y="306">1</text><text x="392" y="49">2</text><text x="1180" y="303">3</text></g>
</svg>`;

export function renderHome(content: Content, embed: string, url: string): string {
  const settings = content['estimator-settings'][0] ?? {};
  const tiers = content['kiln-tiers'];
  const currency = currencyOf(settings);
  const money = (value: string | undefined): string => formatMoney(number(value), currency);
  const studio = settings['Studio name'] ?? '';
  const phone = settings['Text number'] ?? '';
  const surcharged = content.pieces.filter((piece) => number(piece.Surcharge) > 0 && !isOn(piece.Hidden));

  return renderPage({
    title: `${studio}: kiln firing with an instant price`,
    description: `${studio} fires your bisque and glaze ware. Tap your pieces, see how much of the kiln they fill and get a price range right away.`,
    style: 'site',
    head: html`${structuredData(settings, tiers, url)}
<script type="module" src="/@vite/client"></script>
<script type="module" src="/preview/client/stand-in.ts"></script>`,
    body: html`<a class="skip" href="#kiln-estimator">Skip to the estimator</a>
<header class="top">
  <a class="brand" href="/">${mark}<span>${studio}</span></a>
  <nav aria-label="Main">
    <a href="#how">How a firing works</a>
    <a href="#prices">Prices</a>
    <a href="#questions">Questions</a>
    <a href="#contact">Contact</a>
  </nav>
</header>
<main>
<section class="hero" aria-label="Price estimator">
  <div id="kiln-estimator">
    <h1>What will your firing cost?</h1>
    <p>Tap your pieces or type them in. The kiln fills and the price follows.</p>
    <noscript><p>The instant price needs JavaScript. The full price list is further down this page.</p></noscript>
  </div>
  <div class="w-embed w-script">${new Html(embed)}</div>
  ${COLLECTION_KEYS.map((key) => renderCollectionList(key, content[key]))}
  ${dipLine('to-slip')}
</section>

<section id="how" class="how">
  <h2>A day and a half in the kiln</h2>
  ${firingCurve}
  <ol class="steps">
    <li><h3>Drop off</h3><p>Bring bone-dry or bisque ware. We check it, measure it and write your ticket.</p></li>
    <li><h3>We fire</h3><p>The load climbs for about 12 hours. Then the door stays shut for a full day while it cools.</p></li>
    <li><h3>Pick up</h3><p>We text you when the kiln is open. Your pieces wait on a named shelf for two weeks.</p></li>
  </ol>
</section>

<section id="prices" class="prices">
  <div class="prices-intro">
    <h2>You pay for shelf space</h2>
    <p>Every piece takes the square it stands on, with a finger of space around it. A tall piece counts once for each shelf level it blocks.</p>
    <p>Small loads share a shelf with other potters. The minimum charge is ${money(settings['Minimum charge'])} for each drop-off.</p>
  </div>
  <table>
    <caption>Firing price by shelf space</caption>
    <thead><tr><th scope="col">Shelf space</th><th scope="col">Price</th><th scope="col" class="service">Service to book</th></tr></thead>
    <tbody>${tiers.map((tier) => html`
      <tr>
        <th scope="row">${shelfDiagram(number(tier.Shelves), number(settings['Shelves per kiln']) || 5)}<span>${tier.Name}<small>${tier.Description}</small></span></th>
        <td class="price">${money(tier.Price)}</td>
        <td class="service">${tier['Booking service']}</td>
      </tr>`)}
    </tbody>
  </table>
  <div class="additions">
    <h3>Extras</h3>
    <dl>${content.extras.map((extra) => html`<div><dt>${extra.Name}<small>${extra.Description}</small></dt><dd>+${extra['Charge type'] === 'Percent' ? `${extra.Amount ?? ''}%` : money(extra.Amount)}</dd></div>`)}</dl>
  </div>
  <div class="care">
    <h3>Pieces that need more care</h3>
    <dl>${surcharged.map((piece) => html`<div><dt>${piece.Name}</dt><dd>+${money(piece.Surcharge)}</dd></div>`)}</dl>
  </div>
</section>

<section id="questions" class="questions">
  <h2>Before you pack the car</h2>
  <div>
    <details open><summary>How dry do my pieces need to be?</summary><p>Bone dry, which takes about a week in a warm room. If a piece feels cool against your cheek, it still holds water and can burst in the kiln.</p></details>
    <details><summary>Which clay and glaze can I bring?</summary><p>Any clay with a cone rating on the bag. For glaze, bring the jar or its name. If you mixed your own, bring a fired test tile so we can see how far it runs.</p></details>
    <details><summary>How tall can a piece be?</summary><p>Up to three shelf levels, about 18 inches. It blocks every shelf it passes through, so it counts once for each level.</p></details>
    <details><summary>Why is the price a range?</summary><p>Shelf space depends on the real size of your pieces. The range is ${number(settings['Range percent'])}% either way. We measure at drop-off and tell you the final price before anything goes in the kiln.</p></details>
    <details><summary>How long does it take?</summary><p>Allow 7 to 10 days from drop-off to pick-up. If you are in a hurry, add the rush extra to your estimate.</p></details>
    <details><summary>What if something cracks?</summary><p>Drying cracks and glaze faults show up in the fire and are part of the craft. If we damaged a piece, that firing is free.</p></details>
  </div>
</section>
</main>

<footer id="contact" class="contact">
  ${dipLine('to-glaze')}
  <div>
    <h2>Bring your pots by</h2>
    <p>Tuesday to Saturday, 10 to 6. ${settings.Town}, ${settings.Region}.</p>
  </div>
  <a class="phone" href="tel:${phone.replace(/(?!^\+)\D/g, '')}">${phone}</a>
  <a class="pill" href="${settings['Booking URL']}">${settings['Booking button']}</a>
  <p class="small">${studio}</p>
</footer>`,
  });
}
