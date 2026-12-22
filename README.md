# Kiln Firing Estimator

An instant price estimator for Fernhollow Clay Studio, a ceramics studio that fires other potters' work. It runs
inside a Webflow site and reads every price, size, fee, percentage and text from Webflow CMS collections, so the
studio changes a price in the CMS and the page follows.

## Walkthrough

![Recorded walkthrough of the kiln firing estimator: tapping and typing pieces, the price range, the photo prompt, a price edit in the content editor and the phone view](docs/kiln-firing-estimator-walkthrough.gif)

The recording taps and types a load, adds extras, splits a load over two kilns, asks for a photo of a piece without a
price, hands over to the booking page, changes a price in the content editor, runs the content check and ends on the
phone view. Every person and record in it is fictional test data.

## What it does

- **Tap or type.** Visitors tap pieces or type "3 large bowls and a teapot".
- **Kiln meter.** A drawing of the kiln fills shelf by shelf with the actual pieces and names the size that fits:
  quarter shelf, half shelf, full shelf, half kiln, full kiln, or more than one kiln load.
- **Price range with a breakdown.** The ticket shows what is in the price: size, surcharges, extras, minimum charge.
- **Photo prompt.** A piece without a price leads to a prepared text message, by link on a phone and by QR code on a
  computer.
- **Booking handoff.** The button opens the studio's booking page, names the service to choose, and passes campaign
  values along.
- **Content check.** `?estimator-check` shows staff every row that was read and every problem in plain words.

The script calls no server, needs no API key and has no runtime dependencies.

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev
```

| Address | What it is |
| --- | --- |
| http://localhost:4310 | The studio's home page with the estimator |
| http://localhost:4310/cms | Local content editor for the four collections |
| http://localhost:4310/?estimator-check | The home page with the content check open |
| http://localhost:4310/phone | The home page at 390 px width |
| http://localhost:4310/booking | Stand-in for the external booking page, shows what it receives |

There are no logins. The content editor stands in for the Webflow CMS on your computer: saved edits go to
`.working-copy/`, which git ignores, and **Reset** brings the committed files back. `.env.template` lists the two
optional settings, port and content folder.

## How it works

```
cms/*.csv  ->  Webflow collections  ->  hidden lists in the page  ->  kiln-estimator.js  ->  price
```

Webflow publishes each collection as a list in the page's HTML, with the fields in data attributes. The script reads
those lists once, checks every row, and builds the estimator in the page. Nothing is fetched after the page has
loaded. The preview server prints the same markup from the CSV files, which is why a change in the local editor
behaves like a change in the CMS.

| Folder | Contents |
| --- | --- |
| `cms/` | The four collections as CSV files, ready for the Webflow import |
| `src/collections/` | Field list, reader and row checks |
| `src/entry/` | Turns typed text into pieces: digits, number words, plurals, aliases |
| `src/pricing/` | Capacity rule, price and rounding |
| `src/links/` | Booking link, text message link, QR code |
| `src/ui/` | Tiles, kiln, ticket, photo dialog, content check |
| `webflow/embed.html` | What to paste where. The build fills in the code |
| `preview/` | Local server, home page, content editor |
| `docs/` | [Webflow setup](docs/webflow-setup.md) and [changing prices and texts](docs/editing-prices.md) |

### Capacity rule

Each piece takes its shelf area once for every shelf level it blocks: Short 1, Tall 2, Extra tall 3. The sum divided
by the area of one shelf gives the number of shelves, and the smallest size that fits sets the price. A load that
fits exactly, fits. Past the largest size, whole kilns are counted first and the rest gets its own size.

### Price rule

1. Price of the size, plus the surcharges of the pieces.
2. Plus the chosen extras: a percentage of step 1, or a flat fee.
3. A total below the minimum charge is raised to it.
4. The range opens by the range percentage. The low end rounds down and the high end rounds up to the rounding step.
   The low end never goes below the minimum charge.

### Decisions worth knowing

- **A bad row never breaks the page.** A row with a blank or impossible value is left out and reported in the content
  check. If no price can be shown at all, visitors read that the price list is being updated.
- **The tier is a price list, not a formula.** A studio thinks in shelves and kilns. The tiers can be changed, added
  or removed in the CMS without touching code.
- **Several kilns.** The drawing shows the last kiln of the load, and the caption says which one it is.
- **Phones.** iOS and Android read the text of an `sms:` link in different ways, so the link follows the phone. The
  QR code uses a form that both accept.
- **Tracking without personal data.** Five actions go to `dataLayer` and `gtag`. Typed text is never sent.
- **Colours and font come from the site.** Four CSS variables set the colours, and the font is inherited.

## Tests

```sh
npm run check
```

runs all of these in order:

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint with type-aware rules |
| `npm run typecheck` | TypeScript in strict mode |
| `npm test` | Price rules, typed entry, reader, links, QR codes, CSV files against the documented fields |
| `npm run build` | Writes the script, the styles and `dist/embed.html` |
| `npm run size` | The embed against Webflow's limit of 50,000 characters |
| `npm run test:e2e` | The preview in Chrome: tapping, typing, QR code read from the screen, a price edit, booking, accessibility scans |

The browser tests need Google Chrome installed. They use their own port and content folder, so a running preview is
left alone.

## Deployment

The estimator is pasted into Webflow. There is nothing to host.

1. Create the collections and import the files from `cms/`.
2. Add the four lists and one Div Block to the page.
3. Run `npm run build` and paste `dist/embed.html` into a Code Embed.

[docs/webflow-setup.md](docs/webflow-setup.md) has every field, attribute and rule, and the Webflow limits that
matter. After that, staff only need [docs/editing-prices.md](docs/editing-prices.md). A new version of the script
means pasting the embed again. Prices and texts never do.

The preview server is for development only. Do not put it on the internet: the content editor has no login.

## Test data

All people and records are fictional test data. That includes Fernhollow Clay Studio, its prices, its phone number
and its booking address. The phone number is from the range reserved for fiction, and the booking address uses the
reserved domain `.test`.

## License

Proprietary. All rights reserved. See LICENSE.
